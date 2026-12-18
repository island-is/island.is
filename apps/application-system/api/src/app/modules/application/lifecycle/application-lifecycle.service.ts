import { Inject, Injectable } from '@nestjs/common'
import {
  ApplicationService,
  NotificationStatus,
} from '@island.is/application/api/core'
import {
  ApplicationTemplateHelper,
  resolveDeadlineNotifications,
} from '@island.is/application/core'
import { LOGGER_PROVIDER } from '@island.is/logging'
import type { Logger } from '@island.is/logging'
import { ApplicationChargeService } from '../charge/application-charge.service'
import { FileService } from '@island.is/application/api/files'
import {
  CreateHnippNotificationDto,
  NotificationsApi,
} from '@island.is/clients/user-notification'
import { getApplicationTemplateByTypeId } from '@island.is/application/template-loader'
import {
  ApplicationWithAttachments,
  PruningApplication,
  RecordObject,
  ApplicationStatus,
} from '@island.is/application/types'
import {
  getAdminDataForPruning,
  getPostPruneAt,
} from './application-lifecycle.utils'
import { HistoryService } from '@island.is/application/api/history'
import addMonths from 'date-fns/addMonths'
import { createDailyCompletionNotifications } from '@island.is/application/api/payment'
import { FeatureFlagService } from '@island.is/nest/feature-flags'

export interface ApplicationPruning {
  pruned: boolean
  application: PruningApplication
  failedAttachments: object
}

export interface ApplicationPostPruning {
  postPruned: boolean
  application: PruningApplication
}

@Injectable()
export class ApplicationLifeCycleService {
  private processingApplications: ApplicationPruning[] = []
  private pruneNotifications = new Map<string, CreateHnippNotificationDto[]>()
  private processingApplicationsPostPruning: ApplicationPostPruning[] = []

  constructor(
    @Inject(LOGGER_PROVIDER)
    private logger: Logger,
    private applicationService: ApplicationService,
    private historyService: HistoryService,
    private fileService: FileService,
    private applicationChargeService: ApplicationChargeService,
    private readonly notificationApi: NotificationsApi,
    private readonly featureFlagService: FeatureFlagService,
  ) {
    this.logger = logger.child({ context: 'ApplicationLifeCycleService' })
  }

  public async run() {
    // Pruning
    this.logger.info(`Starting application pruning...`)
    await this.fetchApplicationsToBePruned()
    await this.filterInvoicesFromPruning()
    await this.fetchAndSendCurrentScheduledNotifications()
    await this.pruneAttachments()
    await this.pruneApplicationCharge()
    await this.pruneApplicationData()
    await this.reportPruningResults()
    this.logger.info(`Application pruning done.`)

    // Post-pruning
    this.logger.info(`Starting application post-pruning...`)
    await this.fetchApplicationsToBePostPruned()
    await this.postPruneApplicationHistory()
    await this.postPruneApplicationData()
    await this.reportPostPruningResults()
    this.logger.info(`Application post-pruning done.`)
  }

  public getProcessingApplications() {
    return this.processingApplications
  }

  public getProcessingApplicationsPostPruning() {
    return this.processingApplicationsPostPruning
  }

  private async fetchApplicationsToBePruned() {
    const applications =
      (await this.applicationService.findAllDueToBePruned()) as PruningApplication[]

    this.logger.info(`Found ${applications.length} applications to be pruned.`)

    this.processingApplications = applications.map((application) => {
      return {
        pruned: true,
        application,
        failedAttachments: {},
      }
    })

    for (const { application } of this.processingApplications) {
      const notifications = await this.preparePrunedNotification(application)
      if (notifications && notifications.length > 0) {
        this.pruneNotifications.set(application.id, notifications)
      }
    }
  }

  private async filterInvoicesFromPruning() {
    const incompleteWithPayment: ApplicationPruning[] = []
    const incompleteWithInvoicePayments: ApplicationPruning[] = []
    const output: ApplicationPruning[] = []

    // Filter out applications that are not completed and have a successful payment creation
    for (const application of this.processingApplications) {
      if (
        application.application.status !== ApplicationStatus.COMPLETED &&
        application.application.externalData?.createCharge?.status === 'success'
      ) {
        incompleteWithPayment.push(application)
      } else {
        output.push(application)
      }
    }

    if (incompleteWithPayment.length === 0) {
      this.logger.info(
        'No incomplete applications with payment to be extended.',
      )
      return
    }

    const inCompleteApplicationIds = incompleteWithPayment.map(
      (application) => application.application.id,
    )

    // Fetch ids of applications that have invoice payments
    const invoicePaymentApplicationIds =
      await this.applicationChargeService.getInvoicePaymentApplicationIds(
        inCompleteApplicationIds,
      )

    for (const application of incompleteWithPayment) {
      if (invoicePaymentApplicationIds.has(application.application.id)) {
        // Add the applications that have invoice payments to the incompleteWithInvoicePayments array
        incompleteWithInvoicePayments.push(application)
      } else {
        // Add the applications that don't have invoice payments to the output array
        output.push(application)
      }
    }

    this.logger.info(
      `Found ${incompleteWithInvoicePayments.length} applications with invoice payments to be extended.`,
    )
    this.processingApplications = output // Assign the filtered array to the processing applications array

    for (const prunable of incompleteWithInvoicePayments) {
      try {
        const applicationLink =
          await this.applicationChargeService.getApplicationLink(
            prunable.application,
          )
        const oneMonthFromNow = addMonths(new Date(), 1)
        const notifications = createDailyCompletionNotifications(
          applicationLink,
          new Date(),
          oneMonthFromNow,
        )
        await this.applicationService.cancelScheduledNotifications(
          prunable.application.id, // cancel any existing notifications
        )
        await this.applicationService.createScheduledNotifications(
          prunable.application.id,
          prunable.application.state,
          notifications,
        )
        await this.applicationService.update(prunable.application.id, {
          pruneAt: oneMonthFromNow,
        })
      } catch (error) {
        this.logger.error(
          `Failed to extend invoice application ${prunable.application.id}`,
          error,
        )
      }
    }
  }

  private async fetchAndSendCurrentScheduledNotifications() {
    const scheduledNotifications =
      await this.applicationService.findCurrentScheduledNotifications()

    this.logger.info(
      `Found ${scheduledNotifications.length} scheduled notifications to be processed.`,
    )
    const notificationsToSend: {
      notificationId: string
      applicationId: string
      dto: CreateHnippNotificationDto
    }[] = []
    const failedIds: string[] = []
    for (const notification of scheduledNotifications) {
      try {
        if (notification.deadline_key) {
          await this.applicationService.processDeadlineNotification(
            notification.application_id,
            notification.id,
            async (record, current) => {
              const application = record.toJSON<ApplicationWithAttachments>()
              if (
                application.state !== current.application_state ||
                record.userDeleted ||
                record.pruned ||
                (record.pruneAt && record.pruneAt.getTime() <= Date.now())
              )
                return NotificationStatus.CANCELED

              try {
                const template = await getApplicationTemplateByTypeId(
                  application.typeId,
                )
                const config = new ApplicationTemplateHelper(
                  application,
                  template,
                ).getApplicationStateInformation(
                  application.state,
                )?.deadlineNotifications
                if (
                  !config ||
                  !resolveDeadlineNotifications(application, config, true).some(
                    (schedule) => schedule.deadlineKey === current.deadline_key,
                  )
                )
                  return NotificationStatus.CANCELED

                if (
                  config.featureFlag &&
                  !(await this.featureFlagService.getValue(
                    config.featureFlag,
                    false,
                    {
                      nationalId: application.applicant,
                      scope: [],
                      authorization: '',
                      client: '',
                    },
                  ))
                ) {
                  this.logger.info(
                    `Canceling deadline notification ${current.id} for application ${application.id}: feature flag ${config.featureFlag} is disabled`,
                  )
                  return NotificationStatus.CANCELED
                }

                for (const dto of this.getScheduledNotificationDtos(
                  application,
                  current,
                )) {
                  await this.notificationApi.notificationsControllerCreateHnippNotification(
                    {
                      createHnippNotificationDto: dto,
                    },
                  )
                }
                return NotificationStatus.SENT
              } catch (error) {
                this.logger.error(
                  `Failed to send deadline notification ${current.id} for application ${application.id}`,
                  error,
                )
                return NotificationStatus.FAILED
              }
            },
          )
          continue
        }
        // Fetch the application to get the applicant details
        const application = await this.applicationService.findOneById(
          notification.application_id,
        )
        if (!application) {
          continue // Or handle missing application
        }
        for (const dto of this.getScheduledNotificationDtos(
          application,
          notification,
        )) {
          notificationsToSend.push({
            notificationId: notification.id,
            applicationId: application.id,
            dto,
          })
        }
      } catch (error) {
        this.logger.error(
          `Failed to prepare scheduled notification ${notification.id}`,
          error,
        )
        failedIds.push(notification.id)
      } finally {
        if (failedIds.length > 0) {
          await this.applicationService.markScheduledNotificationsFailed(
            failedIds,
          )
        }
      }
    }
    // Pass them off to be sent
    await this.sendScheduledNotifications(notificationsToSend)
  }

  private getScheduledNotificationDtos(
    application: { applicant: string; applicantActors?: string[] },
    notification: { template: string; args?: { key: string; value: string }[] },
  ): CreateHnippNotificationDto[] {
    const actors = application.applicantActors ?? []
    return (actors.length ? [...new Set(actors)] : [application.applicant]).map(
      (recipient) => ({
        recipient,
        ...(actors.length
          ? { onBehalfOf: { nationalId: application.applicant } }
          : {}),
        templateId: notification.template,
        args: notification.args ?? [],
      }),
    )
  }

  private async sendScheduledNotifications(
    notificationsToSend: {
      notificationId: string
      applicationId: string
      dto: CreateHnippNotificationDto
    }[],
  ) {
    const sentIds: string[] = []
    const failedIds: string[] = []
    for (const notification of notificationsToSend) {
      try {
        await this.notificationApi.notificationsControllerCreateHnippNotification(
          {
            createHnippNotificationDto: notification.dto,
          },
        )
        sentIds.push(notification.notificationId) // add successfully sent notifications to the list fo marking as sent
      } catch (error) {
        this.logger.error(
          `Failed to send scheduled notification ${notification.notificationId} for application ${notification.applicationId}`,
          error,
        )
        failedIds.push(notification.notificationId) // add failed notifications to the list to be marked as failed
      }
    }

    this.logger.info(
      `Marking ${sentIds.length} scheduled notifications as sent.`,
    )

    await this.applicationService.markScheduledNotificationsSent(sentIds)
    if (failedIds.length > 0) {
      const sentSet = new Set(sentIds)
      const failedIdsToMark = failedIds.filter((id) => !sentSet.has(id)) // filter out notifications that only partially failed
      await this.applicationService.markScheduledNotificationsFailed(
        failedIdsToMark,
      )
    }
  }

  private async pruneAttachments() {
    for (const prune of this.processingApplications) {
      const result = await this.fileService.deleteAttachmentsForApplication(
        prune.application,
      )
      if (!result.success) {
        prune.pruned = false
        prune.failedAttachments = {
          ...prune.failedAttachments,
          ...result.failed,
        }
      }
    }
  }

  private async pruneApplicationCharge() {
    for (const prune of this.processingApplications) {
      try {
        await this.applicationChargeService.deleteCharge(prune.application)
      } catch (error) {
        prune.pruned = false
        this.logger.error(
          `Application charge prune error on id ${prune.application.id}`,
          error,
        )
      }
    }
  }

  private async pruneApplicationData() {
    for (const prune of this.processingApplications) {
      try {
        let prunedExternalData: RecordObject = {}
        let prunedAnswers: RecordObject = {}

        // Check if template has configured admin data to keep fields in answers/externalData after pruning
        // Note: These fields will then be completely pruned in post-prune
        const template = await getApplicationTemplateByTypeId(
          prune.application.typeId,
        )
        if (
          template?.adminDataConfig?.answers ||
          template?.adminDataConfig?.externalData
        ) {
          if (template?.adminDataConfig?.externalData) {
            prunedExternalData = getAdminDataForPruning(
              prune.application.externalData,
              template.adminDataConfig.externalData.map((x) => x.key),
            )
          }
          if (template?.adminDataConfig?.answers) {
            prunedAnswers = getAdminDataForPruning(
              prune.application.answers,
              template.adminDataConfig.answers.map((x) => x.key),
            )
          }
        }

        let postPruneAt
        if (prune.pruned) {
          await this.applicationService.cancelScheduledNotifications(
            prune.application.id,
          )
          postPruneAt = getPostPruneAt(
            prune.application,
            template?.adminDataConfig?.postPruneDelayOverride,
            {
              onError: (error) =>
                this.logger.error(
                  `Application post-prune date error on id ${prune.application.id}, using the default`,
                  error,
                ),
            },
          )
        }

        const { updatedApplication } = await this.applicationService.update(
          prune.application.id,
          {
            attachments: prune.failedAttachments,
            externalData: prunedExternalData,
            answers: prunedAnswers,
            pruned: prune.pruned,
            postPruneAt: postPruneAt,
          },
        )

        prune.application = updatedApplication as PruningApplication
      } catch (error) {
        prune.pruned = false
        this.logger.error(
          `Application data prune error on id ${prune.application.id}`,
          error,
        )
      }
    }
  }

  private async reportPruningResults() {
    const failed = this.processingApplications.filter(
      (application) => !application.pruned,
    )

    const success = this.processingApplications.filter(
      (application) => application.pruned,
    )

    for (const { application } of success) {
      const notifications = this.pruneNotifications.get(application.id)
      if (notifications) {
        for (const notification of notifications) {
          await this.sendPrunedNotification(notification, application.id)
        }
      }
    }

    this.logger.info(`Successful: ${success.length}, Failed: ${failed.length}`)
  }

  private async preparePrunedNotification(
    application: PruningApplication,
  ): Promise<Array<CreateHnippNotificationDto> | null> {
    try {
      const template = await getApplicationTemplateByTypeId(application.typeId)
      if (!template) {
        return null
      }
      const stateConfig = template.stateMachineConfig.states[application.state]
      const lifeCycle = stateConfig.meta?.lifecycle
      if (lifeCycle && lifeCycle.shouldBePruned && lifeCycle.pruneMessage) {
        try {
          const pruneMessage =
            typeof lifeCycle.pruneMessage === 'function'
              ? lifeCycle.pruneMessage(
                  application as ApplicationWithAttachments,
                )
              : lifeCycle.pruneMessage

          const notificationArray = []
          if (application.applicantActors?.length > 0) {
            application.applicantActors.forEach((actor) => {
              const notification = {
                recipient: actor,
                onBehalfOf: {
                  nationalId: application.applicant,
                },
                templateId: pruneMessage.notificationTemplateId,
                args: pruneMessage.args ?? [],
              }
              notificationArray.push(notification)
            })
          } else {
            const notification = {
              recipient: application.applicant,
              templateId: pruneMessage.notificationTemplateId,
              args: pruneMessage.args ?? [],
            }
            notificationArray.push(notification)
          }

          return notificationArray
        } catch (error) {
          this.logger.error(
            `Failed to prepare pruning notification for application ${application.id}`,
            error,
          )
          return null
        }
      }
      return null
    } catch (error) {
      this.logger.error(
        `Failed to get application template for application typeId ${application.typeId}`,
        error,
      )
      return null
    }
  }

  private async sendPrunedNotification(
    notification: CreateHnippNotificationDto,
    applicationId: string,
  ) {
    try {
      const response =
        await this.notificationApi.notificationsControllerCreateHnippNotification(
          {
            createHnippNotificationDto: notification,
          },
        )
      this.logger.info(
        `Prune notification sent with response: ${JSON.stringify(response)}`,
      )
    } catch (error) {
      this.logger.error(
        `Failed to send pruning notification with error: ${error} for application ${applicationId}`,
      )
    }
  }

  private async fetchApplicationsToBePostPruned() {
    const applications =
      (await this.applicationService.findAllDueToBePostPruned()) as PruningApplication[]

    this.logger.info(
      `Found ${applications.length} applications to be post-pruned.`,
    )

    this.processingApplicationsPostPruning = applications.map((application) => {
      return {
        postPruned: true,
        application,
      }
    })
  }

  private async postPruneApplicationHistory() {
    for (const prune of this.processingApplicationsPostPruning) {
      try {
        await this.historyService.postPruneHistoryByApplicationId(
          prune.application.id,
        )
      } catch (error) {
        prune.postPruned = false
        this.logger.error(
          `Application history post-prune error on id ${prune.application.id}`,
          error,
        )
      }
    }
  }

  private async postPruneApplicationData() {
    for (const prune of this.processingApplicationsPostPruning) {
      try {
        const { updatedApplication } = await this.applicationService.update(
          prune.application.id,
          {
            externalData: {},
            answers: {},
            postPruned: prune.postPruned,
          },
        )

        prune.application = updatedApplication as PruningApplication
      } catch (error) {
        prune.postPruned = false
        this.logger.error(
          `Application data post-prune error on id ${prune.application.id}`,
          error,
        )
      }
    }
  }

  private async reportPostPruningResults() {
    const failed = this.processingApplicationsPostPruning.filter(
      (application) => !application.postPruned,
    )

    const success = this.processingApplicationsPostPruning.filter(
      (application) => application.postPruned,
    )

    this.logger.info(`Successful: ${success.length}, Failed: ${failed.length}`)
  }
}
