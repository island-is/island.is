import { Injectable, Inject } from '@nestjs/common'
import { ApplicationDto } from '../applications/models/dto/application.dto'
import {
  createEnhancedFetch,
  EnhancedFetchAPI,
} from '@island.is/clients/middlewares'
import {
  ApplicantTypesEnum,
  FieldTypesEnum,
  formatFormNumber,
  getHiddenMultisetFieldIds,
  SectionTypes,
} from '@island.is/form-system/shared'
import { AssetTypes } from '@island.is/form-system/enums'
import type { Locale } from '@island.is/shared/types'
import { getLanguageTypeForValueTypeAttribute } from '../../dataTypes/valueTypes/valueType.helper'
import { CustomField } from './models/zendeskCustomField.dto'
import { environment } from '../../../environments'
import { ValueType } from '../../dataTypes/valueTypes/valueType.model'
import { ScreenDto } from '../screens/models/dto/screen.dto'
import { LOGGER_PROVIDER, Logger } from '@island.is/logging'
import {
  Instance,
  mapToCustomFields,
  normalizeZendeskInstance,
} from '../../../utils/zendeskPartiesCustomFieldIds'
import { FileService } from '../file/file.service'
import {
  getApplicationFieldGroups,
  getApplicationFieldItems,
} from '../../../utils/applicationFieldGroups'

@Injectable()
export class ZendeskService {
  enhancedFetch: EnhancedFetchAPI
  private readonly SANDBOX_INSTANCE =
    process.env.FORM_SYSTEM_ZENDESK_TENANT_ID_SANDBOX
  private readonly PROD_INSTANCE =
    process.env.FORM_SYSTEM_ZENDESK_TENANT_ID_PROD
  private readonly SANDBOX_API_KEY =
    process.env.FORM_SYSTEM_ZENDESK_API_KEY_SANDBOX
  private readonly PROD_API_KEY = process.env.FORM_SYSTEM_ZENDESK_API_KEY_PROD
  private readonly HEILSA_API_KEY = process.env.HEILSA_API_KEY
  private readonly HASKOLI_ISLANDS_API_KEY = process.env.HASKOLI_ISLANDS_API_KEY

  private readonly CHECKBOX_TRUE = 'Valið'
  private readonly CHECKBOX_FALSE = 'Ekki valið'

  constructor(
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    private readonly fileService: FileService,
  ) {
    this.enhancedFetch = createEnhancedFetch({
      name: 'form-system-zendesk',
      organizationSlug: 'stafraent-island',
      timeout: 40000,
      logErrorResponseBody: true,
    })
  }

  async sendToZendesk(
    applicationDto: ApplicationDto,
    storedInstance?: string,
    storedBrandId?: string,
    locale: Locale = 'is',
  ): Promise<boolean> {
    let zendeskUser = 'stafraentisland@gmail.com'
    let zendeskBrandId: string | undefined = undefined
    let zendeskInstance = this.SANDBOX_INSTANCE
    const isDevelopmentEnvironment =
      !process.env.name ||
      process.env.name === 'dev' ||
      process.env.name === 'local'
    const useProductionZendesk =
      applicationDto.isTest === false &&
      environment.production === true &&
      !isDevelopmentEnvironment

    if (useProductionZendesk) {
      zendeskInstance = storedInstance || this.PROD_INSTANCE
      zendeskBrandId = storedBrandId
    }

    const supportedZendeskInstance = normalizeZendeskInstance(zendeskInstance)

    if (!supportedZendeskInstance) {
      throw new Error('Unsupported Zendesk tenant')
    }

    let apiKey = this.SANDBOX_API_KEY

    if (useProductionZendesk) {
      apiKey = this.PROD_API_KEY
    }

    if (supportedZendeskInstance === 'heilsa') {
      apiKey = this.HEILSA_API_KEY
      zendeskUser = 'admin@stafraentisland.is'
    } else if (supportedZendeskInstance === 'haskoliislands') {
      apiKey = this.HASKOLI_ISLANDS_API_KEY
      zendeskUser = 'stafraentisland@hi.is'
    }

    if (!apiKey) {
      throw new Error('Zendesk tenant id or API key not configured')
    }

    const zendeskUrl = `https://${supportedZendeskInstance}.zendesk.com`
    const username = `${zendeskUser}/token`
    const credentials = Buffer.from(`${username}:${apiKey}`).toString('base64')

    const { name, email } = this.getNameAndEmail(applicationDto)
    const { body: initialBody, attachmentKeys } = this.constructBody(
      applicationDto,
      locale,
    )

    const customFields = this.getCustomFields(
      applicationDto,
      supportedZendeskInstance,
      locale,
    )
    const subject = applicationDto.formName?.is ?? 'No subject'
    const isInternal = applicationDto.zendeskInternal === true
    const applicationId = applicationDto.id ?? ''

    // Upload rendered attachments sequentially; do not fail the whole submission
    const attachmentTokens: string[] = []
    const missingFilenames: string[] = []

    for (const key of attachmentKeys) {
      const token = await this.uploadAttachmentFromS3Key(
        key,
        applicationId,
        zendeskUrl,
        credentials,
      )

      if (token) {
        attachmentTokens.push(token)
      } else {
        missingFilenames.push(this.displayNameFromS3Key(key))
      }
    }

    const body = this.appendMissingAttachmentsToBody(
      initialBody,
      missingFilenames,
    )

    const success = await this.createTicket(
      applicationId,
      subject,
      body,
      customFields,
      attachmentTokens,
      zendeskUrl,
      credentials,
      zendeskUser,
      name,
      email,
      isInternal,
      zendeskBrandId,
    )

    if (success) {
      this.logger.info('form system application sent to zendesk', {
        applicationId,
        formId: applicationDto.formId,
        formSlug: applicationDto.slug,
        organizationNationalId: applicationDto.organizationNationalId,
        isTest: applicationDto.isTest,
        zendeskInstance: supportedZendeskInstance,
        zendeskBrandId,
        zendeskUser,
        attachmentCount: attachmentTokens.length,
        missingAttachmentCount: missingFilenames.length,
        datadogEvent: 'form_system_application_sent_zendesk',
      })
    }

    return success
  }

  private async createTicket(
    applicationId: string,
    subject: string,
    body: string,
    customFields: CustomField[],
    uploadTokens: string[],
    url: string,
    credentials: string,
    zendeskUser: string,
    name: string,
    email: string,
    isInternal: boolean,
    zendeskBrandId?: string,
  ): Promise<boolean> {
    const serviceUrl = new URL(`${url}/api/v2/tickets.json`)

    const brandId =
      typeof zendeskBrandId === 'string' && /^\d+$/.test(zendeskBrandId.trim())
        ? Number(zendeskBrandId.trim())
        : undefined

    try {
      const response = await this.enhancedFetch(serviceUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Basic ' + credentials,
        },
        body: JSON.stringify({
          ticket: {
            comment: {
              html_body: body,
              public: !isInternal,
              ...(uploadTokens.length ? { uploads: uploadTokens } : {}),
            },
            custom_fields: customFields,
            subject: subject,
            requester: {
              name,
              email,
            },
            ...(brandId ? { brand_id: brandId } : {}),
          },
        }),
      })

      if (!response.ok) {
        this.logger.error(
          `Failed to create ticket for application ${applicationId}`,
          {
            applicationId,
            zendeskHost: serviceUrl.host,
            zendeskPath: serviceUrl.pathname,
            zendeskBrandId,
            zendeskUser,
            hasBrandId: brandId !== undefined,
            isInternal,
            uploadTokenCount: uploadTokens.length,
            customFieldCount: customFields.length,
            status: response.status,
            statusText: response.statusText,
            datadogEvent: 'form_system_zendesk_error',
          },
        )
        return false
      }

      const result = await response.json()
      return result.ticket?.id ? true : false
    } catch (error) {
      this.logger.error(
        `Unexpected error while creating ticket for application ${applicationId}`,
        {
          applicationId,
          zendeskHost: serviceUrl.host,
          zendeskPath: serviceUrl.pathname,
          zendeskBrandId,
          zendeskUser,
          hasBrandId: brandId !== undefined,
          isInternal,
          uploadTokenCount: uploadTokens.length,
          customFieldCount: customFields.length,
          datadogEvent: 'form_system_zendesk_error',
          error,
        },
      )
      return false
    }
  }

  private appendMissingAttachmentsToBody(
    body: string,
    missingFilenames: string[],
  ): string {
    const missing = [...new Set(missingFilenames)].filter((x) => x.length > 0)
    if (missing.length === 0) return body

    const lines = missing
      .map((n) => `• ${n}`)
      .map((line) => this.escapeHtml(line))
      .join('<br />')

    return [
      body,
      '<br />',
      `<p style="margin:0"><strong>Fylgiskjöl sem tókst ekki að hlaða upp:</strong></p>`,
      `<p style="margin:0;padding-left:20px">${lines}</p>`,
    ].join('')
  }

  private async uploadAttachmentFromS3Key(
    s3Key: string,
    applicationId: string,
    url: string,
    credentials: string,
  ): Promise<string | undefined> {
    try {
      const base64 = await this.fileService.getFile(s3Key)
      if (!base64) return undefined

      const buffer = Buffer.from(base64, 'base64')
      const filename = this.fileNameFromS3Key(s3Key)

      return await this.uploadBinaryToZendesk(
        buffer,
        filename,
        'application/octet-stream',
        url,
        credentials,
        applicationId,
      )
    } catch (error) {
      this.logger.error(
        `Unexpected error while attaching S3 file ${s3Key} for application ${applicationId}`,
        {
          applicationId,
          s3Key,
          zendeskHost: new URL(url).host,
          datadogEvent: 'form_system_zendesk_error',
          error,
        },
      )
      return undefined
    }
  }

  private async uploadBinaryToZendesk(
    data: Buffer,
    filename: string,
    contentType: string,
    url: string,
    credentials: string,
    applicationId: string,
  ): Promise<string | undefined> {
    const safeFilename = encodeURIComponent(filename || 'attachment')
    const serviceUrl = new URL(
      `${url}/api/v2/uploads.json?filename=${safeFilename}`,
    )

    try {
      const response = await this.enhancedFetch(serviceUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': contentType,
          Authorization: 'Basic ' + credentials,
        },
        body: data,
      })

      if (!response.ok) {
        this.logger.error(
          `Failed to upload attachment ${filename} for application ${applicationId}`,
          {
            applicationId,
            filename,
            contentType,
            contentLength: data.byteLength,
            zendeskHost: serviceUrl.host,
            zendeskPath: serviceUrl.pathname,
            status: response.status,
            statusText: response.statusText,
            datadogEvent: 'form_system_zendesk_error',
          },
        )
        return undefined
      }

      const result = await response.json()
      return result.upload?.token
    } catch (error) {
      this.logger.error(
        `Unexpected error while uploading attachment ${filename} for application ${applicationId}`,
        {
          applicationId,
          filename,
          contentType,
          contentLength: data.byteLength,
          zendeskHost: serviceUrl.host,
          zendeskPath: serviceUrl.pathname,
          datadogEvent: 'form_system_zendesk_error',
          error,
        },
      )
      return undefined
    }
  }

  private findLoggedInApplicantJson(
    applicationDto: ApplicationDto,
  ): ValueType | undefined {
    for (const section of applicationDto.sections?.filter(
      (section) => section.sectionType === SectionTypes.PARTIES,
    ) ?? []) {
      for (const screen of section.screens ?? []) {
        for (const field of screen.fields ?? []) {
          if (field.fieldType === FieldTypesEnum.APPLICANT) {
            for (const value of field.values ?? []) {
              const json = value?.json as ValueType | undefined
              if (!json) continue
              if (json.isLoggedInUser === true) {
                return json
              }
            }
          }
        }
      }
    }
    return undefined
  }

  private getNameAndEmail(applicationDto: ApplicationDto): {
    name: string
    email: string
  } {
    const json = this.findLoggedInApplicantJson(applicationDto) ?? {}
    const name = json.name ?? 'Nafn fannst ekki'
    const email = json.email ?? 'Netfang fannst ekki'
    return { name, email }
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;')
  }

  private constructBody(
    applicationDto: ApplicationDto,
    locale: Locale,
  ): {
    body: string
    attachmentKeys: string[]
  } {
    const sections =
      applicationDto.sections?.filter(
        (section) =>
          section.sectionType !== SectionTypes.PREMISES &&
          section.sectionType !== SectionTypes.SUMMARY &&
          section.sectionType !== SectionTypes.COMPLETED,
      ) ?? []

    const indent = (px: number) => `padding-left:${px}px`

    const p0 = (inner: string, style = '') =>
      `<p style="margin:0;${style}">${inner}</p>`

    const h = (level: 3 | 4 | 5 | 6, inner: string, style = '') =>
      `<h${level} style="${style}">${inner}</h${level}>`

    const getScreenName = (sectionType: string, screen: ScreenDto) => {
      if (sectionType !== SectionTypes.PARTIES) return screen.name.is

      const applicantField = screen.fields?.find(
        (field) =>
          field.fieldType === FieldTypesEnum.APPLICANT &&
          field.isHidden !== true,
      )

      if (!applicantField) return screen.name.is

      const isLoggedInApplicant = applicantField.values?.some((value) => {
        const json = value?.json
        return (
          json &&
          typeof json === 'object' &&
          (json as Record<string, unknown>).isLoggedInUser === true
        )
      })

      if (isLoggedInApplicant) return 'Rafræn skilríki einstaklings'

      if (
        applicantField.fieldSettings?.applicantType ===
        ApplicantTypesEnum.LEGAL_ENTITY_OF_PROCURATION_HOLDER
      ) {
        return 'Með prókúru fyrir'
      }

      if (
        applicantField.fieldSettings?.applicantType ===
        ApplicantTypesEnum.WARD_OF_LEGAL_GUARDIAN
      ) {
        return 'Með forsjá yfir'
      }

      return 'Í umboði fyrir'
    }

    const formatDateIs = (d?: Date) => d?.toLocaleString('is-IS') ?? ''

    const parts: string[] = []
    const attachmentKeys: string[] = []
    const seenKeys = new Set<string>()

    // Header
    parts.push(
      p0(`<strong>${applicationDto.slug ?? ''}</strong>`),
      p0(
        `<strong>Móttekin:</strong> ${formatDateIs(
          applicationDto.submittedAt,
        )}`,
      ),
      p0(`<strong>Númer:</strong> ${applicationDto.id ?? ''}`),
      '<br />',
    )

    if (sections?.length) {
      for (const section of sections) {
        if (section.isHidden) continue

        if (section.sectionType !== SectionTypes.PARTIES) {
          parts.push(h(3, section.name.is))
        }

        for (const screen of section.screens ?? []) {
          if (screen.isHidden) continue

          const screenName = getScreenName(section.sectionType, screen)
          if (screenName) {
            parts.push(
              h(
                4,
                screenName,
                section.sectionType === SectionTypes.PARTIES ? '' : indent(10),
              ),
            )
          }

          for (const group of getApplicationFieldGroups(
            {
              ...screen,
              fields: screen.fields?.filter(
                (field) => field.fieldType !== FieldTypesEnum.MESSAGE,
              ),
            },
            applicationDto.dependencies,
          )) {
            if (group.number !== undefined) {
              parts.push(
                '<br />',
                h(5, `${group.number}.`, `margin:0;${indent(20)}`),
              )
            }
            for (const field of group.fields.flatMap((field) =>
              field.fieldType === FieldTypesEnum.CHECKBOX
                ? getApplicationFieldItems(field)
                : [field],
            )) {
              if (section.sectionType !== SectionTypes.PARTIES) {
                const requiredMark = field.isRequired ? '*' : ''
                parts.push(
                  h(
                    5,
                    `${this.escapeHtml(field.name?.is ?? '')}${requiredMark}`,
                    `margin:0;${indent(20)}`,
                  ),
                )
              }

              const values = field.values ?? []
              const isMulti = values.length > 1

              for (
                let valueIndex = 0;
                valueIndex < values.length;
                valueIndex++
              ) {
                const value = values[valueIndex]
                const itemNo = valueIndex + 1

                const rawJson = value?.json
                const json =
                  rawJson && typeof rawJson === 'object'
                    ? (rawJson as Record<string, unknown>)
                    : {}

                if (field.fieldType === FieldTypesEnum.FILE) {
                  const keys = this.normalizeS3Keys(
                    (json as Record<string, unknown>)['s3Key'],
                  )

                  for (const k of keys) {
                    if (!seenKeys.has(k)) {
                      seenKeys.add(k)
                      attachmentKeys.push(k)
                    }
                  }

                  const lines = keys.map(
                    (k) => `• ${this.displayNameFromS3Key(k)}`,
                  )

                  const prefixHtml = isMulti
                    ? `<strong>${itemNo}.</strong> `
                    : ''
                  const valHtml = lines.length
                    ? this.escapeHtml(lines.join('\n')).replace(
                        /\r\n|\n|\r/g,
                        '<br />',
                      )
                    : ''

                  parts.push(p0(`${prefixHtml}${valHtml}`, indent(30)))
                  continue
                }

                const assetAttributeKeys =
                  field.fieldType === FieldTypesEnum.ASSETS
                    ? field.fieldSettings?.assetType === AssetTypes.VEHICLE
                      ? ['color', 'model', 'registrationNumber']
                      : field.fieldSettings?.assetType ===
                        AssetTypes.REAL_ESTATE
                      ? [
                          'address',
                          'postalCode',
                          'municipality',
                          'propertyNumber',
                        ]
                      : undefined
                    : undefined
                const entries = Object.entries(json).filter(([key]) =>
                  field.fieldType === FieldTypesEnum.CHECKBOX
                    ? key === 'checkboxValue'
                    : !assetAttributeKeys || assetAttributeKeys.includes(key),
                )
                const isMultiAttribute = entries.length > 1

                // If multi and json is empty -> just write the itemNo (bold)
                if (isMulti && entries.length === 0) {
                  parts.push(p0(`<strong>${itemNo}.</strong>`, indent(30)))
                  continue
                }

                // Multi + multi-attribute: number once above all attributes (bold)
                if (isMulti && isMultiAttribute) {
                  parts.push(p0(`<strong>${itemNo}.</strong>`, indent(30)))
                }

                for (const [key, raw] of entries) {
                  if (
                    field.fieldType === FieldTypesEnum.APPLICANT &&
                    (key === 'delegationType' ||
                      key === 'isLoggedInUser' ||
                      key === 'applicantType' ||
                      ((key === 'address' || key === 'postalCode') &&
                        field.fieldSettings?.isAddressRequired !== true) ||
                      key === 'municipality')
                  ) {
                    continue
                  } else if (
                    (field.fieldType === FieldTypesEnum.DROPDOWN_LIST ||
                      field.fieldType === FieldTypesEnum.RADIO_BUTTONS) &&
                    key === 'value'
                  ) {
                    continue
                  }

                  const val = this.formatValue(raw, field.fieldType, locale)
                  if (
                    (field.fieldType === FieldTypesEnum.APPLICANT ||
                      isMultiAttribute) &&
                    val.trim().length === 0
                  ) {
                    continue
                  }

                  const valHtml = this.escapeHtml(val).replace(
                    /\r\n|\n|\r/g,
                    '<br />',
                  )

                  if (isMultiAttribute) {
                    const attribute = getLanguageTypeForValueTypeAttribute(key)
                    const attrIndent = isMulti ? 40 : 30

                    parts.push(
                      h(
                        6,
                        `${this.escapeHtml(attribute.is)}:`,
                        `display:inline-block;${indent(
                          attrIndent,
                        )};margin-right:4px`,
                      ),
                      `<p style="display:inline-block;margin:0">${valHtml}</p><br />`,
                    )
                  } else {
                    const prefixHtml = isMulti
                      ? `<strong>${itemNo}.</strong> `
                      : ''
                    parts.push(p0(`${prefixHtml}${valHtml}`, indent(30)))
                  }
                }

                if (field.fieldType === FieldTypesEnum.APPLICANT) {
                  parts.push('<br />')
                }
              }
            }
          }
        }
      }
    }

    return { body: parts.join(''), attachmentKeys }
  }

  private normalizeS3Keys(raw: unknown): string[] {
    if (Array.isArray(raw)) {
      return raw.filter(
        (k): k is string => typeof k === 'string' && k.length > 0,
      )
    }
    if (typeof raw === 'string' && raw.length > 0) return [raw]
    return []
  }

  private displayNameFromS3Key(key: string): string {
    // 1) turn s3 key into human filename
    const lastPart = key.split('/').pop() ?? key
    const underscoreIndex = lastPart.indexOf('_')
    const fileName =
      underscoreIndex >= 0 ? lastPart.slice(underscoreIndex + 1) : lastPart

    // 2) truncate middle if long
    const maxLength = 40
    if (fileName.length <= maxLength) return fileName

    const ellipsis = '...'
    const keepLength = maxLength - ellipsis.length
    const start = Math.ceil(keepLength / 2)
    const end = fileName.length - Math.floor(keepLength / 2)

    return `${fileName.slice(0, start)}${ellipsis}${fileName.slice(end)}`
  }

  private fileNameFromS3Key(key: string): string {
    const lastPart = key.split('/').pop() ?? key
    const underscoreIndex = lastPart.indexOf('_')
    return underscoreIndex >= 0 ? lastPart.slice(underscoreIndex + 1) : lastPart
  }

  private getCustomFields(
    applicationDto: ApplicationDto,
    zendeskInstance: Instance,
    locale: Locale,
  ): CustomField[] {
    const customFields: CustomField[] = []

    const subject = applicationDto.formName?.is
      ? applicationDto.formName.is
      : 'No subject'
    const mappedSubject = mapToCustomFields(zendeskInstance, {
      subject: subject,
    })
    customFields.push(...mappedSubject)

    const sections = applicationDto.sections?.filter(
      (section) =>
        section.sectionType !== SectionTypes.PREMISES &&
        section.sectionType !== SectionTypes.SUMMARY &&
        section.sectionType !== SectionTypes.COMPLETED,
    )

    sections?.forEach((section) => {
      section?.screens?.forEach((screen) => {
        screen.fields
          ?.flatMap((field) =>
            field.fieldType === FieldTypesEnum.CHECKBOX
              ? getApplicationFieldItems(field)
              : [field],
          )
          .forEach((field) => {
            if (section.sectionType === SectionTypes.PARTIES) {
              if (
                field.fieldSettings?.applicantType ===
                ApplicantTypesEnum.INDIVIDUAL
              ) {
                const json = field.values?.[0]?.json ?? {}
                const mappedApplicant = mapToCustomFields(zendeskInstance, json)
                customFields.push(...mappedApplicant)
              }
            }

            if (field.fieldSettings?.zendeskIsCustomField === true) {
              const rawId = field.fieldSettings?.zendeskCustomFieldId
              let customFieldId = 0
              if (typeof rawId === 'string' && /^\d+$/.test(rawId)) {
                const n = Number(rawId)
                customFieldId = Number.isSafeInteger(n) && n > 0 ? n : 0
              }

              if (customFieldId === 0) {
                return
              }

              const values: string[] = []
              const isMulti = (field.values?.length ?? 0) > 1

              for (
                let valueIndex = 0;
                valueIndex < (field.values?.length ?? 0);
                valueIndex++
              ) {
                if (
                  getHiddenMultisetFieldIds(
                    screen,
                    applicationDto.dependencies,
                    valueIndex,
                  ).has(field.id)
                )
                  continue
                const fieldValue = field.values?.[valueIndex]
                const rawJson = fieldValue?.json
                const json =
                  rawJson && typeof rawJson === 'object'
                    ? (rawJson as Record<string, unknown>)
                    : {}

                const formattedEntries = Object.entries(json)
                  .map(([key, rawVal]) => {
                    if (rawVal === null || rawVal === undefined) {
                      return undefined
                    }

                    if (
                      field.fieldType === FieldTypesEnum.CHECKBOX &&
                      key !== 'checkboxValue'
                    ) {
                      return undefined
                    }

                    let value = this.formatValue(
                      rawVal,
                      field.fieldType,
                      locale,
                    )

                    if (!value) {
                      return undefined
                    }

                    // if field is a checkbox and value is false, do not include it in custom fields
                    if (field.fieldType === FieldTypesEnum.CHECKBOX) {
                      if (value === this.CHECKBOX_FALSE) {
                        return undefined
                      }
                      value = field.name.is
                    }

                    return {
                      key,
                      value,
                    }
                  })
                  .filter((entry): entry is { key: string; value: string } =>
                    Boolean(entry),
                  )

                if (formattedEntries.length === 0) {
                  continue
                }

                const itemValue =
                  formattedEntries.length > 1
                    ? formattedEntries
                        .map(({ key, value }) => {
                          const attribute =
                            getLanguageTypeForValueTypeAttribute(key)
                          return `${attribute.is}: ${value}`
                        })
                        .join(' | ')
                    : formattedEntries[0].value

                values.push(
                  isMulti ? `${valueIndex + 1}. ${itemValue}` : itemValue,
                )
              }

              if (values.length === 0) {
                return
              }

              if (
                field.fieldType === FieldTypesEnum.CHECKBOX &&
                values.length === 0
              ) {
                return
              }

              // iterate through customFields and check if id already exists.
              // if it does, append the value to the existing field, separated by a comma
              // if it doesn't, add a new field
              const existingField = customFields.find(
                (f) => f.id === customFieldId,
              )
              if (existingField) {
                existingField.value += `, ${values.join(', ')}`
              } else {
                customFields.push({
                  id: customFieldId,
                  value: values.join(', '),
                })
              }
            }
          })
      })
    })

    return customFields
  }

  // eslint-disable-next-line
  private formatValue(val: any, fieldType: string, locale: Locale): string {
    if (fieldType === FieldTypesEnum.NUMBERBOX && typeof val === 'number') {
      return formatFormNumber(val, locale)
    }

    if (fieldType === FieldTypesEnum.CHECKBOX) {
      if (val === true) {
        return this.CHECKBOX_TRUE
      } else {
        return this.CHECKBOX_FALSE
      }
    }

    if (fieldType === FieldTypesEnum.BANK_ACCOUNT && val === '--') {
      return ''
    }

    if (
      fieldType === FieldTypesEnum.DROPDOWN_LIST ||
      fieldType === FieldTypesEnum.RADIO_BUTTONS
    ) {
      if (val === null || val === '' || typeof val !== 'object' || !val.is)
        return ''
      return String(val.is)
    }

    if (fieldType === FieldTypesEnum.ASSETS) {
      if (typeof val === 'object' && val !== null && val.is) {
        return String(val.is)
      }
    }

    if (fieldType === FieldTypesEnum.DATE_PICKER) {
      if (val === null || val === '') return ''

      if (typeof val === 'string') {
        const trimmed = val.trim()

        // Common stored format in this repo: yyyy-MM-dd
        const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
        if (iso) return `${iso[3]}.${iso[2]}.${iso[1]}`

        // Already formatted
        if (/^\d{2}\.\d{2}\.\d{4}$/.test(trimmed)) return trimmed
      }

      const d = val instanceof Date ? val : new Date(String(val))
      if (Number.isNaN(d.getTime())) return ''

      return new Intl.DateTimeFormat('is-IS', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(d)
    }

    if (val === null) {
      return ''
    }
    if (typeof val === 'object') {
      return JSON.stringify(val)
    }
    return String(val)
  }
}
