import { Auth, User } from '@island.is/auth-nest-tools'
import {
  AppointmentBaseDto,
  ConversationAttachmentDto,
  ConversationBaseDto,
  ConversationDetailDto,
  ConversationMessageDto,
  CreateCertificatePaymentIntentDto,
  CreateCertificateRequestBody,
  CreateConversationRequestDto,
  CreateEuPatientConsentDto,
  CreateReplyRequestDto,
  HcpTargetKind,
  HealthDirectorateHealthService,
  HealthDirectorateVaccinationsService,
  OrganDonorDto,
  VaccinationDto,
} from '@island.is/clients/health-directorate'
import { type Logger, LOGGER_PROVIDER } from '@island.is/logging'
import type { ConfigType } from '@island.is/nest/config'
import { DownloadServiceConfig } from '@island.is/nest/config'
import { FeatureFlagService, Features } from '@island.is/nest/feature-flags'
import type { Locale } from '@island.is/shared/types'
import { isDefined } from '@island.is/shared/utils'
import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
} from '@nestjs/common'
import sortBy from 'lodash/sortBy'
import { IntlService } from '@island.is/cms-translations'
import { NAMESPACE, PATIENT_PERMIT_CODE } from './constants'
import {
  HealthDirectorateAppointmentInput,
  HealthDirectorateAppointmentsInput,
} from './dto/appointments.input'
import { HealthDirectoratePaginatedAppointmentsInput } from './dto/paginatedAppointments.input'
import { HealthDirectorateCreateCertificatePaymentIntentInput } from './dto/createCertificatePaymentIntent.input'
import { HealthDirectorateCreateCertificateRequestInput } from './dto/createCertificateRequest.input'
import { HealthDirectorateCreateConversationInput } from './dto/createHealthConversation.input'
import { HealthDirectorateReplyToConversationInput } from './dto/replyToHealthConversation.input'
import {
  MedicineDelegationCreateOrDeleteInput,
  MedicineDelegationInput,
} from './dto/medicineDelegation.input'
import { PermitInput } from './dto/permit.input'
import { HealthDirectorateResponse } from './dto/response.dto'
import {
  getAppointmentLinkActivationWindow,
  mapAppointmentStatus,
  mapAppointmentsOrder,
  toAppointmentAssigneeTypeEnum,
  toAppointmentCancelBlockedReason,
  toAppointmentLinkTypeEnum,
  toAppointmentModalityEnum,
  toAppointmentStatusEnum,
  mapStatusIdToColor,
  mapReferralStatusValueToStatus,
  mapVaccinationStatus,
} from './mappers/basicInformationMapper'
import {
  getWebChatConversationType,
  WEB_CHAT_TYPE_CODE,
  mapConversationMessageContent,
  mapMessagingRecipient,
  toConversationDirectionEnum,
  toConversationReplyBlockedReasonEnum,
  toReplyAvailability,
  toConversationStatusFilter,
} from './mappers/conversationMapper'
import {
  mapCertificate,
  mapCertificateRequest,
  toCertificateTypeCode,
} from './mappers/certificateMapper'
import {
  formatStrength,
  mapDelegationStatus,
  mapDispensationItem,
  mapPrescriptionCategory,
  mapPrescriptionRenewalBlockedReason,
  mapPrescriptionRenewalStatus,
  mapRenewalRecipientBlockedReason,
} from './mappers/medicineMapper'
import { mapPermit, mapPermitHistoryEntry } from './mappers/patientDataMapper'
import { Appointment, Appointments } from './models/appointments.model'
import { HealthDirectoratePaginatedAppointments } from './models/paginatedAppointments.model'
import { AppointmentDetail } from './models/appointmentDetail.model'
import { CancelAppointmentResponse } from './models/cancelAppointmentResponse.model'
import {
  AppointmentCancelOutcomeEnum,
  AppointmentsOrderEnum,
  HealthConversationStatusFilterEnum,
  PermitStatusEnum,
} from './models/enums'
import { MedicineDelegations } from './models/medicineDelegation.model'
import {
  MedicineHistory,
  MedicineHistoryDispensation,
  MedicineHistoryItem,
} from './models/medicineHistory.model'
import { MedicineDispensationsATCInput } from './models/medicineHistoryATC.dto'
import { MedicineDispensationsATC } from './models/medicineHistoryATC.model'
import { Donor, DonorInput, Organ } from './models/organ-donation.model'
import { Countries } from './models/permits/country.model'
import { Permit } from './models/permits/permit.model'
import { PermitHistoryEntry } from './models/permits/permitHistoryEntry.model'
import { PermitReturn } from './models/permits/permitReturn.model'
import { Permits } from './models/permits/permits.model'
import { MedicinePrescriptionDocumentsInput } from './models/prescriptionDocuments.dto'
import { PrescriptionDocuments } from './models/prescriptionDocuments.model'
import { Prescription, Prescriptions } from './models/prescriptions.model'
import {
  PrescriptionRenewalTarget,
  PrescriptionRenewalTargetsResult,
} from './models/renewalTarget.model'
import { ReferralDetail } from './models/referral.model'
import { Referral, Referrals } from './models/referrals.model'
import { HealthDirectorateRenewalInput } from './models/renewal.input'
import { HealthDirectorateTreatment } from './models/treatment.model'
import { HealthDirectorateTreatmentDetail } from './models/treatmentDetail.model'
import { HealthDirectorateTreatmentDocument } from './models/treatmentDocument.model'
import {
  mapTreatment,
  mapTreatmentDetail,
  mapTreatmentDocument,
} from './mappers/treatmentMapper'
import { Vaccination, Vaccinations } from './models/vaccinations.model'
import { WaitlistDetail } from './models/waitlist.model'
import { Waitlist, Waitlists } from './models/waitlists.model'
import { HealthDirectorateHealthConversation } from './models/healthConversation.model'
import { HealthDirectoratePaginatedHealthConversations } from './models/paginatedHealthConversations.model'
import { HealthDirectoratePaginatedHealthConversationsInput } from './dto/paginatedHealthConversations.input'
import { HealthDirectorateHealthConversationAttachment } from './models/healthConversationAttachment.model'
import { HealthDirectorateHealthConversationDetail } from './models/healthConversationDetail.model'
import { HealthDirectorateConversationOrganization } from './models/healthConversationOrganization.model'
import { HealthDirectorateHealthConversationEntry } from './models/healthConversationEntry.model'
import { HealthDirectorateHealthConversationRecipient } from './models/healthConversationRecipient.model'
import { HealthDirectorateCertificate } from './models/certificate.model'
import { HealthDirectorateCertificateRequest } from './models/certificateRequest.model'
import { HealthDirectorateCertificatePaymentIntent } from './models/paymentIntent.model'
import { ActivePregnancy } from './models/activePregnancy.model'
import { PregnancyCommunication } from './models/pregnancyCommunication.model'
import { PregnancyCommunicationDetail } from './models/pregnancyCommunicationDetail.model'
import { ExaminationMeasurement } from './models/examinationMeasurement.model'
import { PregnancyDocument } from './models/pregnancyDocument.model'
import {
  mapActivePregnancy,
  mapPregnancyCommunication,
  mapPregnancyCommunicationDetail,
  mapExaminationMeasurement,
  mapPregnancyDocument,
} from './mappers/pregnancyMapper'

const VIDEO_APPOINTMENTS_FEATURE_FLAG =
  'isServicePortalHealthVideoAppointmentsEnabled' as Features

@Injectable()
export class HealthDirectorateService {
  constructor(
    private readonly vaccinationApi: HealthDirectorateVaccinationsService,
    private readonly healthApi: HealthDirectorateHealthService,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    @Inject(DownloadServiceConfig.KEY)
    private readonly downloadServiceConfig: ConfigType<
      typeof DownloadServiceConfig
    >,
    private readonly intlService: IntlService,
    private readonly featureFlagService: FeatureFlagService,
  ) {}

  private showVideoAppointments(user: User): Promise<boolean> {
    return this.featureFlagService.getValue(
      VIDEO_APPOINTMENTS_FEATURE_FLAG,
      false,
      user,
    )
  }

  /* Organ Donation */
  async getDonorStatus(auth: Auth, locale: Locale): Promise<Donor | null> {
    const data: OrganDonorDto | null = await this.healthApi.getOrganDonation(
      auth,
      locale,
    )
    if (data === null) {
      return null
    }
    const hasExceptionComment: boolean =
      data.exceptionComment !== undefined && data.exceptionComment.length > 0
    const hasExceptions: boolean =
      data.exceptions !== undefined && data.exceptions.length > 0
    const donorStatus: Donor = {
      isDonor: data.isDonor,
      limitations: {
        hasLimitations:
          ((hasExceptionComment || hasExceptions) && data.isDonor) ?? false,
        limitedOrgansList: data.exceptions,
        comment: data.exceptionComment,
      },
      isMinor: data.isMinor ?? false,
      isTemporaryResident: data.isTemporaryResident ?? false,
    }

    return donorStatus
  }

  async getDonationExceptions(
    auth: Auth,
    locale: Locale,
  ): Promise<Array<Organ>> {
    const data = await this.healthApi.getDonationExceptions(auth, locale)

    const limitations: Array<Organ> =
      data?.map((item) => {
        return {
          id: item.id,
          name: item.name,
        }
      }) ?? []

    return limitations
  }

  /* Pregnancy */
  async hasActivePregnancy(auth: Auth): Promise<boolean | null> {
    return this.healthApi.hasActivePregnancy(auth)
  }

  async getActivePregnancy(auth: Auth): Promise<ActivePregnancy | null> {
    const pregnancy = await this.healthApi.getActivePregnancy(auth)
    if (!pregnancy) return null

    return mapActivePregnancy(pregnancy)
  }

  async getPregnancyCommunications(
    auth: Auth,
    pregnancyId: string,
  ): Promise<PregnancyCommunication[] | null> {
    const communications = await this.healthApi.getPregnancyCommunications(
      auth,
      pregnancyId,
    )
    if (!communications) return null

    return communications.flatMap((dto) => {
      const communication = mapPregnancyCommunication(dto)
      if (!communication) {
        this.logger.warn('Unexpected pregnancy communication kind', {
          kind: dto.kind,
          communicationId: dto.id,
          pregnancyId,
        })
        return []
      }
      return [communication]
    })
  }

  async getPregnancyCommunicationDetail(
    auth: Auth,
    pregnancyId: string,
    communicationId: string,
  ): Promise<PregnancyCommunicationDetail | null> {
    const detail = await this.healthApi.getPregnancyCommunicationDetail(
      auth,
      pregnancyId,
      communicationId,
    )
    if (!detail) return null

    const mapped = mapPregnancyCommunicationDetail(detail)
    if (!mapped) {
      this.logger.warn('Unexpected pregnancy communication detail kind', {
        kind: detail.kind,
        communicationId,
        pregnancyId,
      })
      return null
    }
    return mapped
  }

  async getPregnancyMeasurements(
    auth: Auth,
    pregnancyId: string,
  ): Promise<ExaminationMeasurement[] | null> {
    const measurements = await this.healthApi.getPregnancyMeasurements(
      auth,
      pregnancyId,
    )
    if (!measurements) return null

    return measurements.map(mapExaminationMeasurement).filter(isDefined)
  }

  async getPregnancyDocuments(
    auth: Auth,
    pregnancyId: string,
  ): Promise<PregnancyDocument[] | null> {
    const documents = await this.healthApi.getPregnancyDocuments(
      auth,
      pregnancyId,
    )
    if (!documents) return null

    return documents.map(mapPregnancyDocument).filter(isDefined)
  }

  async updateDonorStatus(
    auth: Auth,
    input: DonorInput,
    locale: Locale,
  ): Promise<void> {
    const filteredList =
      input.organLimitations?.filter((item) => item !== 'other') ?? []

    return await this.healthApi.updateOrganDonation(
      auth,
      {
        isDonor: input.isDonor,
        exceptions: filteredList,
        exceptionComment: input.comment,
      },
      locale,
    )
  }

  /* Vaccinations */
  async getVaccinations(
    auth: Auth,
    locale: Locale,
  ): Promise<Vaccinations | null> {
    const data = await this.vaccinationApi.getVaccinationDiseaseDetail(
      auth,
      locale === 'is' ? 'is' : 'en',
    )
    if (!data) {
      return null
    }

    const vaccinations: Array<Vaccination> =
      data.map((item) => {
        return {
          id: item.diseaseId,
          name: item.diseaseName,
          description: item.diseaseDescription,
          isFeatured: item.isFeatured,
          status: mapVaccinationStatus(item.vaccinationStatus),
          statusName: item.vaccinationStatusName,
          statusColor: item.vaccinationStatusColor,
          lastVaccinationDate: item.lastVaccinationDate ?? null,
          comments: item.comments,
          vaccinationsInfo: item.vaccinations?.map(
            (vaccination: VaccinationDto) => {
              return {
                id: vaccination.id,
                name: vaccination.vaccineCodeDescriptionShort,
                date: vaccination.vaccinationDate,
                age: vaccination.vaccinationAge,
                url: vaccination.vaccineUrl,
                comment: vaccination.generalComment,
                rejected: vaccination.rejected,
                location: vaccination.vaccinationLocation,
              }
            },
          ),
        }
      }) ?? []

    return { vaccinations }
  }

  /* Waitlists */
  async getWaitlists(auth: Auth, locale: Locale): Promise<Waitlists | null> {
    const data = await this.healthApi.getWaitlists(auth, locale)

    if (!data) {
      return null
    }

    const waitlists: Array<Waitlist> =
      data.map((item) => {
        return {
          id: item.id,
          statusId: mapStatusIdToColor(item.statusId),
          lastUpdated: item.lastUpdated,
          name: item.name ?? '',
          waitBegan: item.waitBeganDate,
          organization: item.organizationName?.toString() ?? '',
          status: item.statusDisplay?.toString() ?? '',
        }
      }) ?? []

    return { waitlists }
  }

  /* Waitlist */
  async getWaitlist(
    auth: Auth,
    locale: Locale,
    id: string,
  ): Promise<WaitlistDetail | null> {
    const data = await this.getWaitlists(auth, locale)

    if (!data) {
      return null
    }

    const waitlist: Waitlist | undefined = data.waitlists.find(
      (item) => item.id === id,
    )

    return { data: waitlist }
  }

  /* Referrals */
  async getReferrals(auth: Auth, locale: Locale): Promise<Referrals | null> {
    const data = await this.healthApi.getReferrals(auth, locale)

    if (!data) {
      return null
    }

    const referrals: Array<Referral> =
      data.map((item) => {
        return {
          id: item.id,
          serviceName: item.serviceName,
          createdDate: item.createdDate,
          validUntilDate: item.validUntilDate,
          stateDisplay: item.statusDisplay,
          status: mapReferralStatusValueToStatus(item.statusValue),
          diagnoses: item.diagnoses?.join(', '),
          fromContactInfo: item.fromContactInfo,
          toContactInfo: item.toContactInfo,
        }
      }) ?? []

    return { referrals }
  }

  /* Referral */
  async getReferral(
    auth: Auth,
    locale: Locale,
    id: string,
  ): Promise<ReferralDetail | null> {
    const data = await this.getReferrals(auth, locale)

    if (!data) {
      return null
    }

    const referral: Referral | undefined = data.referrals.find(
      (item) => item.id === id,
    )

    return { data: referral }
  }

  /* Prescriptions */
  async getPrescriptions(
    auth: Auth,
    locale: Locale,
  ): Promise<Prescriptions | null> {
    const data = await this.healthApi.getPrescriptions(auth, locale)

    if (!data) {
      return null
    }
    const prescriptions: Array<Prescription> =
      data.map((item) => {
        return {
          id: item.prescriptionId,
          productId: item.product.id,
          name: item.product.name,
          type: item.product.type,
          form: item.product.form,
          strength: formatStrength(item.product.strength),
          url: item.product.url,
          quantity: item.product?.quantity?.toString(),
          prescriberName: item.prescriber.name,
          medCardDrugId: item.medCard?.id,
          medCardDrugCategory: item.medCard?.category,
          issueDate: item.issueDate,
          expiryDate: item.expiryDate,
          dosageInstructions: item.dosageInstructions,
          indication: item.indication,
          totalPrescribedAmount: item.prescribedAmountDisplay,
          category: item.category
            ? mapPrescriptionCategory(item.category)
            : undefined,
          isRenewable: item.renewal.isRenewable,
          renewResponseMessage: item.renewal.responseMessage,
          renewalBlockedReason: item.renewal.blockedReason
            ? mapPrescriptionRenewalBlockedReason(item.renewal.blockedReason)
            : undefined,
          renewalStatus: item.renewal.status
            ? mapPrescriptionRenewalStatus(item.renewal.status)
            : undefined,
          amountRemaining: item.amountRemainingDisplay,
          dispensations: item.dispensations.flatMap((dispensation) => {
            return dispensation.dispensedItems.map((dispensedItem) => {
              return {
                id: dispensation.id,
                pharmacy: dispensation.dispensingAgentName,
                date: dispensation.dispensationDate,
                count: item.dispensations.length,
                itemId: dispensedItem.productId,
                name: dispensedItem.productName,
                strength: formatStrength(dispensedItem.productStrength),
                amount: dispensedItem.dispensedAmountDisplay,
              }
            })
          }),
        }
      }) ?? []

    return { prescriptions }
  }

  /* Renewal */
  async postRenewal(auth: Auth, input: HealthDirectorateRenewalInput) {
    await this.healthApi.postRenewalPrescription(auth, input.id, {
      nodeId: input.nodeId,
      groupId: input.groupId,
      ...(input.treatmentId ? { treatmentId: input.treatmentId } : {}),
    })

    return null
  }

  /* Renewal targets */
  async getPrescriptionRenewalTargets(
    auth: Auth,
    id: string,
  ): Promise<PrescriptionRenewalTarget[] | null> {
    const data = await this.healthApi.getRenewalTargets(auth, id)

    if (!data) {
      return null
    }

    return data.map((item) => this.toRenewalTarget(item))
  }

  async getPrescriptionRenewalTargetsResult(
    auth: Auth,
    id: string,
  ): Promise<PrescriptionRenewalTargetsResult | null> {
    const options = await this.healthApi.getRenewalTargetsV2(auth, id)

    if (options) {
      return {
        targets: options.targets.map((item) => this.toRenewalTarget(item)),
        blockedReason: mapRenewalRecipientBlockedReason(options.blockedReason),
      }
    }

    const targets = await this.getPrescriptionRenewalTargets(auth, id)

    if (!targets) {
      return null
    }

    return { targets, blockedReason: null }
  }

  private toRenewalTarget(item: {
    groupId: number
    nodeId: string
    name: string
    description?: string | null
    treatmentId?: string | null
  }): PrescriptionRenewalTarget {
    return {
      groupId: item.groupId,
      nodeId: item.nodeId,
      name: item.name,
      description: item.description ?? undefined,
      treatmentId: item.treatmentId ?? undefined,
    }
  }

  /* Prescription Documents */
  async getPrescriptionDocuments(
    auth: Auth,
    input: MedicinePrescriptionDocumentsInput,
  ): Promise<PrescriptionDocuments | null> {
    const data = await this.healthApi.getPrescriptionDocuments(auth, input.id)

    if (!data) {
      return null
    }

    const documents = data.map((item) => {
      return {
        id: item.typeId.toString(),
        name: item.name,
        url: item.path,
      }
    })

    return { documents, id: input.id }
  }

  /* Medicine History */
  async getMedicineHistory(
    auth: Auth,
    locale: Locale,
  ): Promise<MedicineHistory | null> {
    const data = await this.healthApi.getGroupedDispensations(auth, locale)
    if (!data) {
      return null
    }

    const medicineHistory: Array<MedicineHistoryItem> =
      data.map((item) => {
        return {
          id: item.product.id,
          name: item.product.name,
          strength: formatStrength(item.product.strength),
          atcCode: item.product.atcCode,
          indication: item.indication,
          lastDispensationDate: item.lastDispensationDate,
          dispensationCount: item.dispensationCount,
          dispensations: item.dispensations.map(mapDispensationItem),
        }
      }) ?? []

    return { medicineHistory }
  }

  /* Medicine dispensations for specific ATC code */
  async getMedicineDispensationsForATC(
    auth: Auth,
    locale: Locale,
    input: MedicineDispensationsATCInput,
  ): Promise<MedicineDispensationsATC | null> {
    const data = await this.healthApi.getDispensations(
      auth,
      input.atcCode,
      locale,
    )
    if (!data) {
      return null
    }

    const dispensations: Array<MedicineHistoryDispensation> =
      data.map(mapDispensationItem)

    return { dispensations }
  }
  /* Medicine Delegations */
  async getMedicineDelegations(
    auth: Auth,
    locale: Locale,
    input: MedicineDelegationInput,
  ): Promise<MedicineDelegations | null> {
    const medicineDelegations = await this.healthApi.getMedicineDelegations(
      auth,
      locale,
      input.status
        .filter((status) => status !== PermitStatusEnum.unknown)
        .map((status) =>
          status === PermitStatusEnum.awaitingApproval ? 'pending' : status,
        ),
    )

    if (!medicineDelegations) {
      return null
    }

    const data: MedicineDelegations = {
      items: medicineDelegations.map((item) => ({
        cacheId: [
          item.toNationalId,
          item.validFrom?.toISOString() || 'no-start',
          item.validTo?.toISOString() || 'no-end',
          item.status,
          locale,
        ].join('-'),
        name: item.toName,
        nationalId: item.toNationalId,
        dates: {
          from: item.validFrom,
          to: item.validTo,
        },
        isActive: item.status === 'active',
        status: mapDelegationStatus(item.status),
        lookup: item.commissionType === 1,
      })),
    }
    return { items: sortBy(data.items, 'status') }
  }

  async postMedicineDelegation(
    auth: Auth,
    input: MedicineDelegationCreateOrDeleteInput,
  ): Promise<HealthDirectorateResponse> {
    return await this.healthApi
      .putMedicineDelegation(auth, {
        commissionType: input.lookup ? 1 : 0,
        toNationalId: input.nationalId,
        validFrom: input.from?.toISOString(),
        validTo: input.to?.toISOString(),
        isActive: true,
      })
      .then(() => {
        return { success: true }
      })
      .catch(() => {
        return {
          success: false,
          message: 'Failed to create medicine delegation',
        }
      })
  }

  async deleteMedicineDelegation(
    auth: Auth,
    input: MedicineDelegationCreateOrDeleteInput,
  ): Promise<HealthDirectorateResponse> {
    return await this.healthApi
      .putMedicineDelegation(auth, {
        isActive: false,
        toNationalId: input.nationalId,
        commissionType: input.lookup ? 1 : 0,
      })
      .then(() => {
        return { success: true }
      })
      .catch(() => {
        return {
          success: false,
          message: 'Failed to deactivate medicine delegation',
        }
      })
  }

  /* Patient data - Permits */
  async getPermits(auth: Auth, locale: Locale): Promise<Permits | null> {
    const response = await this.healthApi.getPermits(auth, locale)

    if (!response) {
      return null
    }

    const consent: Permit | null = response.consent
      ? mapPermit(response.consent, locale)
      : null

    const history: PermitHistoryEntry[] = (response.history ?? []).map(
      mapPermitHistoryEntry,
    )

    return { consent, history }
  }

  /* Patient data - Permit countries */
  async getPermitCountries(
    auth: Auth,
    locale: Locale,
  ): Promise<Countries | null> {
    const countries = await this.healthApi.getPermitCountries(auth, locale)

    if (!countries) {
      return null
    }

    return {
      data: countries,
    }
  }

  /* Patient data - Create approval */
  async createPermit(
    auth: Auth,
    input: PermitInput,
  ): Promise<PermitReturn | null> {
    const mappedInput: CreateEuPatientConsentDto = {
      codes: [PATIENT_PERMIT_CODE], // Fixed code for patient summary consent
      countryCodes: input.countryCodes,
      validFrom: new Date(input.validFrom),
      validTo: new Date(input.validTo),
    }
    const response = await this.healthApi.createPermit(auth, mappedInput)
    return response ? { status: true } : null
  }

  /* Patient data - invalidate permit */
  async invalidatePermit(auth: Auth): Promise<PermitReturn | null> {
    const data = await this.healthApi.deactivatePermit(auth)
    return data != null ? { status: true } : null
  }

  /* Appointments */
  public async getAppointments(
    user: User,
    input: HealthDirectorateAppointmentsInput,
  ): Promise<Appointments | null> {
    const [data, showVideo] = await Promise.all([
      this.healthApi.getAppointments(
        user,
        input.from,
        input.status
          ?.map((status) => mapAppointmentStatus(status))
          .filter(isDefined),
      ),
      this.showVideoAppointments(user),
    ])
    if (!data) {
      return null
    }

    const visibleData = showVideo
      ? data
      : data.filter((item) => item.modality !== 'VIDEO')

    // Sort data by startTime before mapping
    const sortedData = [...visibleData].sort((a, b) => {
      if (!a.startTime || !b.startTime) return 0
      return new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
    })

    return { data: sortedData.map((item) => this.mapAppointment(item)) }
  }

  public async getPaginatedAppointments(
    user: User,
    input: HealthDirectoratePaginatedAppointmentsInput,
  ): Promise<HealthDirectoratePaginatedAppointments | null> {
    const status = input.status
      ?.map((status) => mapAppointmentStatus(status))
      .filter(isDefined)
    const [page, showVideo] = await Promise.all([
      this.healthApi.getPaginatedAppointments(user, {
        fromStartTime: input.from,
        toStartTime: input.to,
        status: status?.length ? status : undefined,
        order: mapAppointmentsOrder(input.order ?? AppointmentsOrderEnum.ASC),
        limit: input.limit,
        after: input.after,
        before: input.before,
      }),
      this.showVideoAppointments(user),
    ])
    if (!page) return null

    const visibleData = showVideo
      ? page.data
      : page.data.filter((item) => item.modality !== 'VIDEO')

    return {
      data: visibleData.map((item) => this.mapAppointment(item)),
      totalCount: page.totalCount,
      pageInfo: page.pageInfo,
    }
  }

  private mapAppointment(item: AppointmentBaseDto): Appointment {
    return {
      id: item.id,
      date: item.startTime,
      title: item.description,
      status: toAppointmentStatusEnum(item.status),
      modality: toAppointmentModalityEnum(item.modality),
      duration: item.duration,
      location: item.location
        ? {
            name: item.location.name,
            organization: item.location.organization,
            address: item.location.address,
            city: item.location.city,
            latitude: item.location.latitude,
            longitude: item.location.longitude,
          }
        : undefined,
      instruction: item.patientInstruction,
      practitioners: item.practitioners ?? [],
      assignees:
        item.assignees
          ?.map((a) => {
            const type = toAppointmentAssigneeTypeEnum(a.type)
            return type ? { type, name: a.name } : null
          })
          .filter(isDefined) ?? [],
    }
  }

  public async getAppointmentById(
    user: User,
    input: HealthDirectorateAppointmentInput,
  ): Promise<AppointmentDetail | null> {
    const { id } = input
    const [item, showVideo] = await Promise.all([
      this.healthApi.getAppointmentById(user, id),
      this.showVideoAppointments(user),
    ])
    if (!item) {
      return null
    }
    if (!showVideo && item.modality === 'VIDEO') {
      return null
    }

    return {
      id: item.id,
      date: item.startTime,
      title: item.description,
      status: toAppointmentStatusEnum(item.status),
      modality: toAppointmentModalityEnum(item.modality),
      instruction: item.patientInstruction,
      duration: item.duration,
      location: item.location
        ? {
            name: item.location.name,
            organization: item.location.organization,
            address: item.location.address,
            department: item.location.department,
            wing: item.location.wing,
            floor: item.location.floor,
            room: item.location.room,
            directions: item.location.directions,
            link: item.location.link,
            locationLinks: item.location.links,
            city: item.location.city,
            postalCode: item.location.postalCode,
            country: item.location.country,
            latitude: item.location.latitude,
            longitude: item.location.longitude,
            phoneNumber: item.location.phoneNumber,
            openingHoursText: item.location.openingHours?.text,
          }
        : undefined,
      practitioners: item.practitioners ?? [],
      assignees:
        item.assignees
          ?.map((a) => {
            const type = toAppointmentAssigneeTypeEnum(a.type)
            return type ? { type, name: a.name } : null
          })
          .filter(isDefined) ?? [],
      links: item.links
        ?.map((l) => {
          const type = toAppointmentLinkTypeEnum(l.type)
          if (!type) {
            return null
          }
          return {
            type,
            url: l.url,
            ...getAppointmentLinkActivationWindow(type, item.startTime),
          }
        })
        .filter(isDefined),
      canCancel: item.canCancel,
      cancelBlockedReason: toAppointmentCancelBlockedReason(
        item.canCancel,
        item.canCancelBefore,
      ),
      canCancelBefore: item.canCancelBefore,
    }
  }

  public async requestAppointmentCancellation(
    auth: Auth,
    input: HealthDirectorateAppointmentInput,
  ): Promise<CancelAppointmentResponse> {
    const result = await this.healthApi.cancelAppointment(auth, input.id)

    switch (result) {
      case 'CANCELLED':
        return { outcome: AppointmentCancelOutcomeEnum.CANCELLED }
      case 'REFUSED':
        return { outcome: AppointmentCancelOutcomeEnum.REFUSED }
      case 'BLOCKED':
        return { outcome: AppointmentCancelOutcomeEnum.BLOCKED }
      case 'UNCONFIRMED':
        return { outcome: AppointmentCancelOutcomeEnum.UNCONFIRMED }
    }
  }

  /*
   * Legacy path for the deployed native app's Boolean mutation: it treats
   * false and a thrown error the same, so refusals and timeouts map to false.
   */
  public async cancelAppointment(
    auth: Auth,
    input: HealthDirectorateAppointmentInput,
  ): Promise<boolean> {
    const result = await this.healthApi.cancelAppointment(auth, input.id)
    return result === 'CANCELLED'
  }

  /* Health Conversations */

  private mapConversationAttachment(
    a: ConversationAttachmentDto,
    conversationId: string,
    messageId: string,
  ): HealthDirectorateHealthConversationAttachment {
    return {
      id: String(a.id),
      fileName: a.fileName,
      description: a.description,
      downloadServiceURL: `${this.downloadServiceConfig.baseUrl}/download/v1/health/conversations/${conversationId}/${messageId}/${a.id}`,
    }
  }

  private mapConversationOrganization(c: {
    organizationNationalId?: string
    organizationName?: string
    departmentName?: string
  }): HealthDirectorateConversationOrganization | undefined {
    return c.organizationNationalId
      ? {
          nationalId: c.organizationNationalId,
          name: c.organizationName,
          departmentName: c.departmentName,
        }
      : undefined
  }

  private mapConversationEntry(
    m: ConversationMessageDto,
    conversationId: string,
  ): HealthDirectorateHealthConversationEntry {
    return {
      id: m.id,
      direction: toConversationDirectionEnum(m.direction),
      messageSentAt: m.messageSentAt,
      messageTextContent: m.messageTextContent,
      content: mapConversationMessageContent(m),
      senderGroupName: m.senderGroupName,
      attachments: m.attachments.map((a) =>
        this.mapConversationAttachment(a, conversationId, m.id),
      ),
      certificateId: m.certificateId,
      requiresPayment: m.requiresPayment,
      paid: m.paid,
      amountIsk: m.amountIsk,
      pendingPaymentId: m.pendingPaymentId,
      pendingPaymentStartedAt: m.pendingPaymentStartedAt,
    }
  }

  private mapConversationDetail(
    c: ConversationDetailDto,
  ): HealthDirectorateHealthConversationDetail {
    return {
      id: c.id,
      title: c.title,
      startDate: c.conversationStartDate,
      messageCount: c.messageCount,
      lastMessageSentAt: c.lastMessageSentAt,
      lastSenderGroupName: c.groupName ?? c.lastSenderGroupName,
      groupName: c.groupName ?? c.lastSenderGroupName,
      treatmentId: c.treatmentId,
      organization: this.mapConversationOrganization(c),
      hasAttachment: c.hasAttachment,
      isStarred: c.isStarred,
      isArchived: c.isArchived,
      patientCanReply: c.patientCanReply,
      replyBlockedReason: toConversationReplyBlockedReasonEnum(
        c.replyBlockedReason,
      ),
      replyAvailability: toReplyAvailability(c),
      patientReplyWindowDays: c.patientReplyWindowDays ?? undefined,
      isRead: !c.unread,
      messages: c.messages.map((m) => this.mapConversationEntry(m, c.id)),
    }
  }

  /* Treatments */

  async getTreatments(
    auth: Auth,
  ): Promise<HealthDirectorateTreatment[] | null> {
    const items = await this.healthApi.getTreatments(auth)
    if (!items) return null

    return items.map(mapTreatment)
  }

  async getTreatment(
    auth: Auth,
    id: string,
  ): Promise<HealthDirectorateTreatmentDetail | null> {
    const treatment = await this.healthApi.getTreatment(auth, id)
    if (!treatment) return null

    return mapTreatmentDetail(treatment)
  }

  async getTreatmentDocuments(
    auth: Auth,
    id: string,
  ): Promise<HealthDirectorateTreatmentDocument[] | null> {
    const documents = await this.healthApi.getTreatmentDocuments(auth, id)
    if (!documents) return null

    return documents.map(mapTreatmentDocument)
  }

  async getHealthConversations(
    auth: Auth,
    status?: HealthConversationStatusFilterEnum,
    starred?: boolean,
  ): Promise<HealthDirectorateHealthConversation[] | null> {
    const items = await this.healthApi.getConversations(
      auth,
      status ? toConversationStatusFilter(status) : undefined,
      starred,
    )
    if (!items) return null

    return items.map((c) => this.mapConversationBase(c))
  }

  async getPaginatedHealthConversations(
    auth: Auth,
    input?: HealthDirectoratePaginatedHealthConversationsInput,
  ): Promise<HealthDirectoratePaginatedHealthConversations | null> {
    const page = await this.healthApi.getPaginatedConversations(auth, {
      ...input,
      status: input?.status
        ? toConversationStatusFilter(input.status)
        : undefined,
    })
    if (!page) return null

    return {
      data: page.data.map((c) => this.mapConversationBase(c)),
      totalCount: page.totalCount,
      pageInfo: page.pageInfo,
    }
  }

  private mapConversationBase(
    c: ConversationBaseDto,
  ): HealthDirectorateHealthConversation {
    return {
      id: c.id,
      title: c.title,
      messageCount: c.messageCount,
      lastMessageSentAt: c.lastMessageSentAt,
      lastSenderGroupName: c.groupName ?? c.lastSenderGroupName,
      groupName: c.groupName ?? c.lastSenderGroupName,
      treatmentId: c.treatmentId,
      organization: this.mapConversationOrganization(c),
      hasAttachment: c.hasAttachment,
      isStarred: c.isStarred,
      isArchived: c.isArchived,
      isRead: !c.unread,
    }
  }

  async getHealthConversation(
    auth: Auth,
    id: string,
  ): Promise<HealthDirectorateHealthConversationDetail | null> {
    const c = await this.healthApi.getConversation(auth, id)
    if (!c) return null

    return this.mapConversationDetail(c)
  }

  async createHealthConversation(
    auth: Auth,
    input: HealthDirectorateCreateConversationInput,
  ): Promise<HealthDirectorateHealthConversationDetail | null> {
    // The web chat entry is advertised in allowedMessageTypes but is an
    // external link, not a conversation type Hekla knows about.
    if (input.patientInitiatedTypeCode === WEB_CHAT_TYPE_CODE) {
      throw new BadRequestException(
        'patientInitiatedTypeCode is not a valid conversation type',
      )
    }

    const body: CreateConversationRequestDto = {
      nodeId: input.nodeId,
      groupId: input.groupId,
      treatmentId: input.treatmentId ?? undefined,
      patientInitiatedTypeCode: input.patientInitiatedTypeCode ?? undefined,
      title: input.title ?? '',
      messageTextContent: input.messageTextContent,
    }

    const c = await this.healthApi.createConversation(auth, body)
    if (!c) return null

    return this.mapConversationDetail(c)
  }

  async replyToHealthConversation(
    auth: Auth,
    id: string,
    input: HealthDirectorateReplyToConversationInput,
  ): Promise<HealthDirectorateHealthConversationDetail | null> {
    const body: CreateReplyRequestDto = {
      messageTextContent: input.messageTextContent,
    }

    const c = await this.healthApi.replyToConversation(auth, id, body)
    if (!c) return null

    return this.mapConversationDetail(c)
  }

  async markHealthConversationAsRead(auth: Auth, id: string): Promise<boolean> {
    await this.healthApi.markConversationAsRead(auth, id)
    return true
  }

  async archiveHealthConversation(auth: Auth, id: string): Promise<boolean> {
    await this.healthApi.archiveConversation(auth, id)
    return true
  }

  async unarchiveHealthConversation(auth: Auth, id: string): Promise<boolean> {
    await this.healthApi.unarchiveConversation(auth, id)
    return true
  }

  async starHealthConversation(auth: Auth, id: string): Promise<boolean> {
    await this.healthApi.starConversation(auth, id)
    return true
  }

  async unstarHealthConversation(auth: Auth, id: string): Promise<boolean> {
    await this.healthApi.unstarConversation(auth, id)
    return true
  }

  async getHealthConversationRecipients(
    auth: Auth,
    locale: Locale = 'is',
  ): Promise<HealthDirectorateHealthConversationRecipient[] | null> {
    const items = await this.healthApi.getMessagingRecipients(auth, locale)
    if (!items) return null

    const { formatMessage } = await this.intlService.useIntl(NAMESPACE, locale)
    const webChat = getWebChatConversationType(formatMessage)

    return items.map((item) => {
      const recipient = mapMessagingRecipient(item, formatMessage)
      // The web chat is staffed by primary care, so only the patient's
      // primary-care clinic advertises it. A link-out entry without a link
      // would render as a broken regular option, so it is also skipped if
      // the URL was blanked in Contentful.
      if (item.kind !== HcpTargetKind.PRIMARY_CARE || !webChat.externalLinkUrl)
        return recipient
      return {
        ...recipient,
        allowedMessageTypes: [...recipient.allowedMessageTypes, webChat],
      }
    })
  }

  /* Certificates */

  async createCertificateRequest(
    auth: Auth,
    input: HealthDirectorateCreateCertificateRequestInput,
  ): Promise<HealthDirectorateCertificateRequest | null> {
    if (input.endDate < input.startDate) {
      throw new BadRequestException('endDate must be on or after startDate')
    }

    const body: CreateCertificateRequestBody = {
      nodeId: input.nodeId,
      groupId: input.groupId,
      treatmentId: input.treatmentId ?? undefined,
      certificateType: toCertificateTypeCode(input.certificateType),
      recipientName: input.recipientName,
      startDate: input.startDate,
      endDate: input.endDate,
      note: input.note,
    }

    const request = await this.healthApi.createCertificateRequest(auth, body)
    if (!request) return null

    return mapCertificateRequest(request)
  }

  async getCertificate(
    auth: Auth,
    id: string,
  ): Promise<HealthDirectorateCertificate | null> {
    const certificate = await this.healthApi.getCertificate(auth, id)
    if (!certificate) return null

    return mapCertificate(certificate)
  }

  async createCertificatePaymentIntent(
    auth: Auth,
    input: HealthDirectorateCreateCertificatePaymentIntentInput,
    locale: Locale = 'is',
  ): Promise<HealthDirectorateCertificatePaymentIntent> {
    const body: CreateCertificatePaymentIntentDto = {
      returnUrl: input.returnUrl,
      cancelUrl: input.cancelUrl,
    }

    const intent = await this.healthApi.createCertificatePaymentIntent(
      auth,
      input.id,
      body,
      locale,
    )
    // The upstream contract marks the intent required on success — a missing
    // body is an upstream fault, and the mutation is non-nullable on it.
    if (!intent) {
      throw new BadGatewayException(
        'Payment intent missing from upstream response',
      )
    }

    return {
      paymentId: intent.paymentId,
      paymentPageUrl: intent.paymentPageUrl,
    }
  }
}
