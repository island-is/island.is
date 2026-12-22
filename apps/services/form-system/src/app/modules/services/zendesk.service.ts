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
  parseInformationLinks,
  parseInformationText,
  partyRole,
  partyScreenName,
  SectionTypes,
} from '@island.is/form-system/shared'
import { AssetTypes } from '@island.is/form-system/enums'
import type { Locale } from '@island.is/shared/types'
import { getLanguageTypeForValueTypeAttribute } from '../../dataTypes/valueTypes/valueType.helper'
import { CustomField } from './models/zendeskCustomField.dto'
import { environment } from '../../../environments'
import { ValueType } from '../../dataTypes/valueTypes/valueType.model'
import { LOGGER_PROVIDER, Logger } from '@island.is/logging'
import {
  Instance,
  mapToCustomFields,
  normalizeZendeskInstance,
} from '../../../utils/zendeskPartiesCustomFieldIds'
import { FileService } from '../file/file.service'
import { getApplicationFieldItems } from '../../../utils/applicationFieldGroups'
import {
  applicationHeader,
  applicationPremises,
  applicationSections,
  colors,
  displayGroups,
  fieldLabel,
  fieldLines,
  messageLink,
  textFor,
  translations,
} from '../../../utils/applicationPresentation'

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
    application: ApplicationDto,
    locale: Locale,
  ): {
    body: string
    attachmentKeys: string[]
  } {
    const parts: string[] = []
    const attachmentKeys = new Set<string>()
    const escape = (text: string) =>
      this.escapeHtml(text).replace(/\r\n|\n|\r/g, '<br />')
    const inlineLinks = (parts: { text: string; href?: string }[]) =>
      parts
        .map(({ text, href }) =>
          href
            ? `<a href="${this.escapeHtml(href)}">${escape(text)}</a>`
            : escape(text),
        )
        .join('')
    const border = `border:1px solid ${colors.border};border-radius:5px`
    const sectionHeading = (name: string) => {
      if (name)
        parts.push(
          `<h3 style="background-color:${colors.sectionHeader};color:${
            colors.ink
          };padding:10px 14px;margin:18px 0 8px;border-radius:4px">${escape(
            name,
          )}</h3>`,
        )
    }
    const screenHeading = (name: string) => {
      if (name)
        parts.push(
          `<h4 style="${border};background-color:${
            colors.accentMinimal
          };padding:8px 12px;margin:8px 0 8px 10px">${escape(name)}</h4>`,
        )
    }
    const message = (
      heading: string,
      description: string,
      link?: { label: string; url: string },
    ) => {
      if (!heading && !description && !link) return
      parts.push('<div style="margin:10px 0 8px 6px">')
      if (heading)
        parts.push(`<h5 style="margin:0 0 6px">${escape(heading)}</h5>`)
      if (description)
        parts.push(
          `<p style="margin:0">${inlineLinks(
            parseInformationLinks(description),
          )}</p>`,
        )
      if (link)
        parts.push(
          `<a href="${this.escapeHtml(link.url)}">${escape(link.label)}</a>`,
        )
      parts.push('</div>')
    }
    const answer = (label: ReturnType<typeof fieldLabel>, html: string) => {
      parts.push(`<div style="${border};padding:14px 16px;margin:0 0 8px">`)
      if (label)
        parts.push(
          `<h5 style="margin:0 0 6px">${
            typeof label === 'string' ? escape(label) : inlineLinks(label)
          }</h5>`,
        )
      parts.push(
        `<p style="margin:0;padding-left:16px">${
          html || escape(textFor(translations.noAnswer, locale))
        }</p></div>`,
      )
    }

    const { organizationName, receivedAt } = applicationHeader(
      application,
      locale,
    )
    parts.push(
      `<div style="color:${colors.ink}">`,
      '<div style="padding-left:4pt">',
    )
    for (const line of [application.slug, organizationName]) {
      if (line) parts.push(`<p style="margin:0">${escape(line)}</p>`)
    }
    if (receivedAt)
      parts.push(
        `<p style="margin:0">${textFor(
          translations.received,
          locale,
        )}: ${escape(receivedAt)}</p>`,
      )
    parts.push('</div>')

    const premises = applicationPremises(application, locale)
    if (premises) {
      sectionHeading(premises.name)
      screenHeading(textFor(translations.premisesIntroduction, locale))
      parts.push('<div style="margin-left:20px">')
      for (const premise of premises.values) {
        message(
          textFor(premise.title, locale),
          textFor(premise.description, locale),
        )
      }
      answer(
        textFor(translations.premisesAgreement, locale),
        premises.agreement,
      )
      parts.push('</div>')
    }

    for (const section of applicationSections(application)) {
      const isParties = section.sectionType === SectionTypes.PARTIES
      sectionHeading(
        isParties && locale === 'is'
          ? 'Rafræn skilríki'
          : textFor(section.name, locale),
      )
      const showLabel = !isParties
      for (const screen of section.screens ?? []) {
        if (screen.isHidden) continue
        screenHeading(
          (isParties && partyScreenName(screen.fields, locale)) ||
            textFor(screen.name, locale),
        )
        for (const { number, fields } of displayGroups(
          screen,
          application,
          locale,
        )) {
          if (number === undefined) {
            parts.push('<div style="margin-left:20px">')
          } else {
            parts.push(
              `<div style="${border};margin:0 0 8px 20px;padding:7px 8px 0">`,
              `<h5 style="margin:0 0 4px">${number}.</h5>`,
            )
          }
          for (const {
            item,
            listTitle,
            informationText: info,
            populatedCheckbox,
          } of fields) {
            if (item.fieldType === FieldTypesEnum.MESSAGE) {
              message(
                textFor(item.name, locale),
                info,
                messageLink(item, locale),
              )
              continue
            }
            if (item.fieldType !== FieldTypesEnum.APPLICANT && info.trim()) {
              message('', info)
            }
            if (showLabel && listTitle)
              parts.push(
                `<h5 style="margin:0 0 6px 6px">${inlineLinks(
                  parseInformationText(listTitle),
                )}</h5>`,
              )

            if (item.fieldType === FieldTypesEnum.FILE) {
              for (const value of item.values ?? []) {
                for (const key of this.normalizeS3Keys(value.json?.s3Key)) {
                  attachmentKeys.add(key)
                }
              }
            }
            const assetType =
              item.fieldType === FieldTypesEnum.ASSETS
                ? item.fieldSettings?.assetType
                : undefined
            const allowedKeys =
              assetType === AssetTypes.REAL_ESTATE
                ? ['address', 'postalCode', 'municipality', 'propertyNumber']
                : undefined
            const html = fieldLines(item, locale, allowedKeys)
              .map(({ prefix, text }) =>
                prefix
                  ? `<strong>${escape(prefix.trim())}</strong> ${escape(text)}`
                  : escape(text),
              )
              .join('<br />')
            const label = showLabel
              ? fieldLabel(item, locale, populatedCheckbox)
              : item.fieldType === FieldTypesEnum.APPLICANT
              ? partyRole(
                  item.values?.[0]?.json,
                  item.fieldSettings?.applicantType,
                  locale,
                )
              : ''
            answer(label, html)
          }
          parts.push('</div>')
        }
      }
    }
    parts.push(
      `<p style="color:${colors.muted};font-size:11px">${textFor(
        translations.applicationNumber,
        locale,
      )}: ${escape(application.id ?? '')}</p>`,
      '</div>',
    )
    return { body: parts.join(''), attachmentKeys: [...attachmentKeys] }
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
