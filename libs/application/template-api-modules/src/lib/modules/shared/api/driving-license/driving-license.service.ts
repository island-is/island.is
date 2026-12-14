import { Inject, Injectable } from '@nestjs/common'
import { TemplateApiError } from '@island.is/nest/problem'
import type { Auth } from '@island.is/auth-nest-tools'
import { BaseTemplateApiService } from '../../../base-template-api.service'
import { coreErrorMessages, getValueViaPath } from '@island.is/application/core'
import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'

import {
  StudentAssessment,
  DrivingLicense,
  HasQualitySignature,
  CanApplyForRenewal65,
} from './types'
import {
  DrivingLicenseBookService,
  Organization as DrivingLicenseBookSchool,
} from '@island.is/api/domains/driving-license-book'
import {
  DrivingLicenseApi,
  Jurisdiction,
  TeacherV4,
} from '@island.is/clients/driving-license'
import sortTeachers from './sortTeachers'
import { TemplateApiModuleActionProps } from '../../../../types'
import {
  CurrentLicenseParameters,
  PhotoLookupCheckParameters,
} from '@island.is/application/types'
import {
  getFakeData,
  buildFakeCurrentLicense,
  buildFakeQualityPhoto,
  buildFakeQualitySignature,
  buildFakeQualityPhotoAndSignature,
  buildFakeAllPhotosFromThjodskra,
  buildFakeDrivingAssessment,
} from './drivingLicenseFakeData'

@Injectable()
export class DrivingLicenseProviderService extends BaseTemplateApiService {
  constructor(
    private readonly drivingLicenseService: DrivingLicenseApi,
    private readonly drivingLicenseBookService: DrivingLicenseBookService,
    @Inject(LOGGER_PROVIDER) private logger: Logger,
  ) {
    super('DrivingLicenseShared')
  }

  private async hasTeachingRights(auth: Auth): Promise<boolean> {
    return await this.drivingLicenseService.getIsTeacher({ auth })
  }

  async getHasTeachingRights({
    auth,
  }: TemplateApiModuleActionProps): Promise<boolean> {
    const teachingRights = await this.hasTeachingRights(auth)
    if (teachingRights) {
      return true
    } else {
      throw new TemplateApiError(
        {
          title: coreErrorMessages.drivingLicenseNoTeachingRightsTitle,
          summary: coreErrorMessages.drivingLicenseNoTeachingRightsSummary,
        },
        400,
      )
    }
  }

  async getTeacherRights({ auth }: TemplateApiModuleActionProps) {
    const teachingRights = await this.drivingLicenseBookService.getTeacher(
      auth.nationalId,
    )
    if (teachingRights.rights) {
      return teachingRights
    } else {
      throw new TemplateApiError(
        {
          title: coreErrorMessages.drivingLicenseNoTeachingRightsTitle,
          summary: coreErrorMessages.drivingLicenseNoTeachingRightsSummary,
        },
        400,
      )
    }
  }

  async getisEmployee({
    auth,
  }: TemplateApiModuleActionProps): Promise<boolean> {
    const isEmployee = await this.drivingLicenseBookService.isSchoolStaff(auth)
    if (isEmployee) {
      return isEmployee
    } else {
      throw new TemplateApiError(
        {
          title: coreErrorMessages.drivingLicenseNotEmployeeTitle,
          summary: coreErrorMessages.drivingLicenseNotEmployeeSummary,
        },
        400,
      )
    }
  }

  async drivingSchoolForEmployee({
    auth,
  }: TemplateApiModuleActionProps): Promise<DrivingLicenseBookSchool> {
    return this.drivingLicenseBookService
      .isSchoolStaff(auth)
      .then((isEmployee) => {
        if (isEmployee) {
          return this.drivingLicenseBookService.getSchoolForSchoolStaff(auth)
        } else {
          throw new TemplateApiError(
            {
              title: coreErrorMessages.drivingLicenseNotEmployeeTitle,
              summary: coreErrorMessages.drivingLicenseNotEmployeeSummary,
            },
            400,
          )
        }
      })
      .catch(() => {
        throw new TemplateApiError(
          {
            title: coreErrorMessages.drivingLicenseNotEmployeeTitle,
            summary: coreErrorMessages.drivingLicenseNotEmployeeSummary,
          },
          400,
        )
      })
  }

  async teachers(): Promise<TeacherV4[]> {
    const teachers = await this.drivingLicenseService.getTeachersV4()
    if (teachers) {
      return teachers.sort(sortTeachers)
    } else {
      throw new TemplateApiError(
        {
          title: coreErrorMessages.failedDataProvider,
          summary: coreErrorMessages.errorDataProvider,
        },
        400,
      )
    }
  }

  async currentLicense({
    auth,
    application,
    params,
  }: TemplateApiModuleActionProps<CurrentLicenseParameters>): Promise<DrivingLicense> {
    let drivingLicense

    const fakeData = getFakeData(application.answers)
    if (fakeData) {
      drivingLicense = buildFakeCurrentLicense(fakeData)
    } else {
      if (params?.useLegacyVersion) {
        drivingLicense =
          await this.drivingLicenseService.legacyGetCurrentLicense({
            nationalId: auth.nationalId,
            auth,
          })
      } else {
        drivingLicense = await this.drivingLicenseService.getCurrentLicense({
          auth,
        })
      }
    }

    const categoryB = (drivingLicense?.categories ?? []).find(
      (cat) => cat.name === 'B' || cat.nr === 'B',
    )

    // Validate that user has the necessary categories
    const today = new Date()
    if (
      params?.validCategories &&
      (!drivingLicense?.categories ||
        !drivingLicense.categories.some(
          (x) =>
            (!x.expires || x.expires >= today) &&
            params.validCategories?.includes(
              (params?.useLegacyVersion ? x.name : x.nr) || '',
            ),
        ))
    ) {
      throw new TemplateApiError(
        {
          title: coreErrorMessages.drivingLicenseMissingValidCategory,
          summary: coreErrorMessages.drivingLicenseMissingValidCategory,
        },
        400,
      )
    }

    const categoryNames = params?.withCategoryNames
      ? await this.getCategoryNames()
      : null

    return {
      currentLicense: categoryB ? categoryB.nr || categoryB.name : null,
      remarks: drivingLicense?.remarks ?? [],
      categories: categoryNames
        ? drivingLicense?.categories?.map((category) => {
            const name = categoryNames.get(category.nr?.toUpperCase() ?? '')
            return name ? { ...category, description: name } : category
          })
        : drivingLicense?.categories,
      id: drivingLicense?.id,
      birthCountry: drivingLicense?.birthCountry,
      issued: drivingLicense?.issued,
      expires: drivingLicense?.expires,
      publishPlaceName: drivingLicense?.publishPlaceName,
    }
  }

  // Best effort: display text only, so a failed lookup returns null.
  private async getCategoryNames(): Promise<Map<string, string> | null> {
    try {
      const names = await this.drivingLicenseService.getCategoryNames()
      return new Map(
        names.flatMap(({ nr, heiti }) =>
          nr && heiti ? [[nr.toUpperCase(), heiti] as const] : [],
        ),
      )
    } catch (e) {
      this.logger.warn('Failed to resolve RLS category names', { error: e })
      return null
    }
  }

  async canApplyForRenewal65({
    auth,
    application,
  }: TemplateApiModuleActionProps): Promise<CanApplyForRenewal65> {
    // The license is faked, so RLS has nothing to check.
    if (getFakeData(application.answers)) {
      return { result: true, errorCode: null, messageIs: null, messageEn: null }
    }

    let answer
    try {
      answer = await this.drivingLicenseService.getCanApplyForRenewal65({
        auth,
      })
    } catch (e) {
      // Not fatal: eligibility then fails with "no answer, try again later".
      this.logger.warn('RLS canApply for renewal 65 failed', { error: e })
      return {
        result: false,
        errorCode: null,
        messageIs: null,
        messageEn: null,
        lookupFailed: true,
      }
    }
    const { result, errorCode } = answer
    if (result || !errorCode) {
      return {
        result,
        errorCode: errorCode ?? null,
        messageIs: null,
        messageEn: null,
      }
    }

    const description = await this.describeErrorCode(errorCode)
    return {
      result,
      errorCode,
      messageIs: description?.descriptionIs ?? null,
      messageEn: description?.descriptionEn ?? null,
    }
  }

  // Best effort: display text only, so it must not fail the data step.
  private async describeErrorCode(code: string) {
    try {
      const descriptions =
        await this.drivingLicenseService.getErrorCodeDescriptions()
      return descriptions.find((d) => d.code === code) ?? null
    } catch (e) {
      this.logger.warn('Failed to resolve RLS error code description', {
        code,
        error: e,
      })
      return null
    }
  }

  async qualityPhoto({
    auth,
    application,
  }: TemplateApiModuleActionProps): Promise<{
    hasQualityPhoto: boolean
    qualityPhoto: string | null
  }> {
    const fakeData = getFakeData(application.answers)
    if (fakeData) {
      return buildFakeQualityPhoto(fakeData)
    }

    const hasQualityPhoto = await this.drivingLicenseService.getHasQualityPhoto(
      { auth },
    )

    const qualityPhoto = await this.drivingLicenseService.getQualityPhoto({
      auth,
    })

    return {
      hasQualityPhoto,
      qualityPhoto: qualityPhoto?.data || null,
    }
  }

  async qualitySignature({
    auth,
    application,
  }: TemplateApiModuleActionProps): Promise<HasQualitySignature | null> {
    const fakeData = getFakeData(application.answers)
    if (fakeData) {
      return buildFakeQualitySignature(fakeData)
    }

    const hasQualitySignature =
      await this.drivingLicenseService.getHasQualitySignature({
        auth,
      })
    return {
      hasQualitySignature,
    }
  }

  async qualityPhotoAndSignature({
    auth,
    application,
  }: TemplateApiModuleActionProps) {
    const fakeData = getFakeData(application.answers)
    if (fakeData) {
      const fake = buildFakeQualityPhotoAndSignature(fakeData)
      // undefined = "use real data"; null = "fake no photo"; object = fake photo
      if (fake !== undefined) {
        return fake
      }
    }

    try {
      const result =
        await this.drivingLicenseService.getQualityPhotoAndSignature({
          auth,
        })
      // Some legacy RLS records return metadata + signature but no photo
      // binary. Submission still resolves the photo by imageId, but log the
      // case so we can spot patterns (image type, date range, frequency).
      if (result && result.imageId != null && !result.pohto) {
        this.logger.info(
          '[driving-license] quality photo metadata returned without binary',
          {
            imageTypeId: result.imageTypeId,
            imageTypeName: result.imageTypeName,
            imageDate: result.imageDate,
          },
        )
      }
      return result
    } catch {
      // Marked so photoLookupCheck can tell a failed lookup from "no photo"
      return { fetchFailed: true }
    }
  }

  async allPhotosFromThjodskra({
    auth,
    application,
  }: TemplateApiModuleActionProps) {
    const fakeData = getFakeData(application.answers)
    if (fakeData) {
      const fake = buildFakeAllPhotosFromThjodskra(fakeData)
      // undefined = "use real data"; the substitution helper otherwise returns
      // either fake images or { images: [] } (fake "no photos").
      if (fake !== undefined) {
        return fake
      }
    }

    try {
      return await this.drivingLicenseService.getAllPhotosFromThjodskra({
        auth,
      })
    } catch {
      // Return empty rather than throwing, so applicants who have a license
      // registry photo can still continue while Thjodskra is down. The marker
      // lets photoLookupCheck block everyone else with a retryable error
      // instead of reading the failure as "no photo".
      return { images: [], fetchFailed: true }
    }
  }

  async photoLookupCheck({
    application,
    params,
  }: TemplateApiModuleActionProps<PhotoLookupCheckParameters>): Promise<void> {
    const { externalData } = application
    const thjodskra = getValueViaPath<{
      images?: Array<{ contentSpecification?: string }>
      fetchFailed?: boolean
    }>(externalData, 'allPhotosFromThjodskra.data')
    const rlsPhotoAndSignature = getValueViaPath<{
      imageId?: number | null
      fetchFailed?: boolean
    }>(externalData, 'qualityPhotoAndSignature.data')

    const thjodskraLookupFailed = thjodskra?.fetchFailed === true
    const rlsLookupFailed =
      params?.rlsPhotoSource === 'qualityPhotoAndSignature' &&
      rlsPhotoAndSignature?.fetchFailed === true
    if (!thjodskraLookupFailed && !rlsLookupFailed) {
      return
    }

    const hasRlsPhoto =
      params?.rlsPhotoSource === 'qualityPhotoAndSignature'
        ? rlsPhotoAndSignature?.imageId != null
        : getValueViaPath<boolean>(
            externalData,
            'qualityPhoto.data.hasQualityPhoto',
          ) === true
    const hasThjodskraPhoto = (thjodskra?.images ?? []).some(
      (p) => p.contentSpecification === 'FACIAL',
    )
    if (hasRlsPhoto || hasThjodskraPhoto) {
      return
    }

    this.logger.info(
      '[driving-license] photo lookup failed and no photo found, blocking data step',
      {
        thjodskraLookupFailed,
        rlsLookupFailed,
        rlsPhotoSource: params?.rlsPhotoSource,
      },
    )
    throw new TemplateApiError(
      {
        title: coreErrorMessages.drivingLicensePhotoLookupFailedTitle,
        summary: coreErrorMessages.drivingLicensePhotoLookupFailedSummary,
      },
      503,
    )
  }

  async jurisdictions(): Promise<Jurisdiction[]> {
    return await this.drivingLicenseService.getListOfJurisdictions()
  }

  private async getDrivingAssessment(
    auth: Auth,
  ): Promise<StudentAssessment | null> {
    const assessment = await this.drivingLicenseService.getDrivingAssessment({
      auth,
    })

    if (!assessment) {
      return null
    }

    let teacherName: string | null
    if (assessment.nationalIdTeacher) {
      const teacherLicense =
        await this.drivingLicenseService.legacyGetCurrentLicense({
          nationalId: assessment.nationalIdTeacher,
        })
      teacherName = teacherLicense?.name || null
    } else {
      teacherName = null
    }

    return {
      studentNationalId: assessment.nationalIdStudent,
      teacherNationalId: assessment.nationalIdTeacher,
      teacherName,
    }
  }

  async drivingAssessment({
    auth,
    application,
  }: TemplateApiModuleActionProps): Promise<StudentAssessment | null> {
    const fakeData = getFakeData(application.answers)
    if (fakeData) {
      return buildFakeDrivingAssessment()
    }

    return await this.getDrivingAssessment(auth)
  }
}
