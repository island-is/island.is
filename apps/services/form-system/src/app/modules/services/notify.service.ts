import { Inject, Injectable } from '@nestjs/common'
import { ConfigType, XRoadConfig } from '@island.is/nest/config'
import { LOGGER_PROVIDER, Logger } from '@island.is/logging'
import {
  createEnhancedFetch,
  EnhancedFetchAPI,
} from '@island.is/clients/middlewares'
import { NotificationResponseDto } from '../applications/models/dto/notification.response.dto'
import { NotificationDto } from '../applications/models/dto/notification.dto'
import { BodyRequestDto } from './models/body.request.dto'
import { NotificationCommands } from '@island.is/form-system/shared'
import nodeFetch from 'node-fetch'
import { AuthService } from './auth.service'

@Injectable()
export class NotifyService {
  enhancedFetch: EnhancedFetchAPI
  private readonly populateFetch: EnhancedFetchAPI

  constructor(
    private readonly authService: AuthService,
    @Inject(XRoadConfig.KEY)
    private readonly xRoadConfig: ConfigType<typeof XRoadConfig>,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
  ) {
    this.enhancedFetch = createEnhancedFetch({
      name: 'form-system-notify-service',
      organizationSlug: 'stafraent-island',
      timeout: 40000,
      logErrorResponseBody: true,
    })
    this.populateFetch = createEnhancedFetch({
      name: 'form-system-populate-service',
      organizationSlug: 'stafraent-island',
      timeout: 40000,
      logErrorResponseBody: false,
      fetch: (input, init) =>
        nodeFetch(input, { ...init, size: 16 * 1024 * 1024 }),
    })
  }
  private readonly xroadBase = this.xRoadConfig.xRoadBasePath
  private readonly xroadClient = this.xRoadConfig.xRoadClient

  logRequest(
    notificationDto: NotificationDto & { fieldIdentifier?: string },
    destination: string,
  ): void {
    if (
      (!process.env.name || process.env.name === 'local') &&
      (notificationDto.command === NotificationCommands.POPULATE ||
        notificationDto.command === NotificationCommands.VALIDATE)
    ) {
      console.log(
        `Form system ${notificationDto.command} request to ${destination}:`,
        JSON.stringify({ notification: notificationDto }, null, 2),
      )
    }
  }

  async sendNotification(
    notificationDto: NotificationDto & { fieldIdentifier?: string },
    url: string,
  ): Promise<NotificationResponseDto & { population?: unknown }> {
    const logContext = {
      applicationId: notificationDto.applicationId,
      formSlug: notificationDto.slug,
      isTest: notificationDto.isTest,
      notificationCommand: notificationDto.command,
      ...(notificationDto.fieldIdentifier !== undefined && {
        fieldIdentifier: notificationDto.fieldIdentifier,
      }),
      organizationNationalId: notificationDto.organizationNationalId,
      url,
    }

    if (!this.xroadBase || !this.xroadClient) {
      this.logger.error('form system notification configuration missing', {
        ...logContext,
        missingXRoadBase: !this.xroadBase,
        missingXRoadClient: !this.xroadClient,
        datadogEvent: 'form_system_notification_send_failed',
      })
      return { operationSuccessful: false }
    }
    let accessToken = ''
    let audkenni = ''
    try {
      const loginResponse = await this.authService.getAccessToken(url)
      accessToken = loginResponse.accessToken
      audkenni = loginResponse.audkenni
    } catch (error) {
      this.logger.error('form system notification token acquisition failed', {
        ...logContext,
        datadogEvent: 'form_system_notification_send_failed',
        error,
      })
      return { operationSuccessful: false }
    }

    const notificationRequest: BodyRequestDto = {
      notification: notificationDto,
      ...(audkenni ? { audkenni } : {}),
    }

    const xRoadPath = `${this.xroadBase}${url}`

    const populate = notificationDto.command === NotificationCommands.POPULATE
    try {
      this.logRequest(notificationDto, xRoadPath)
      const fetch = populate ? this.populateFetch : this.enhancedFetch
      const response = await fetch(xRoadPath, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Road-Client': this.xroadClient,
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(notificationRequest),
      })

      const responseData = await response.json()

      if (!response.ok) {
        this.logger.error('form system notification request failed', {
          ...logContext,
          status: response.status,
          statusText: response.statusText,
          ...(!populate && { responseError: responseData.error }),
          datadogEvent: 'form_system_notification_send_failed',
        })
      }

      let operationSuccessful = response.ok

      if (populate && response.ok && responseData.success === false) {
        this.logger.warn('form system population rejected', {
          ...logContext,
          datadogEvent: 'form_system_notification_send_failed',
        })
        operationSuccessful = false
      }

      if (notificationDto.command === NotificationCommands.SUBMIT) {
        if (response.ok && responseData.success !== true) {
          this.logger.error('form system notification submit rejected', {
            ...logContext,
            responseError: responseData.error ?? 'no error detail',
            responseSuccess: responseData.success,
            datadogEvent: 'form_system_notification_send_failed',
          })
        }
        operationSuccessful = response.ok && responseData.success === true
      }

      const externalSystemResponse = {
        operationSuccessful: operationSuccessful,
        screen: responseData.screen,
        screenError: responseData.screenError,
        ...(populate &&
          operationSuccessful && {
            population: responseData.population,
          }),
      }
      if (operationSuccessful) {
        this.logger.info('form system notification sent', {
          ...logContext,
          status: response.status,
          datadogEvent: 'form_system_notification_sent',
        })
      }
      return externalSystemResponse
    } catch (error) {
      this.logger.error('form system notification send failed', {
        ...logContext,
        datadogEvent: 'form_system_notification_send_failed',
        ...(!populate && { error }),
      })
      return { operationSuccessful: false }
    }
  }
}
