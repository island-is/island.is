import {
  FieldTypesEnum,
  parseInformationLinks,
  parseInformationText,
  partyRole,
  partyScreenName,
  SectionTypes,
} from '@island.is/form-system/shared'
import type { Locale } from '@island.is/shared/types'
import PDFDocument from 'pdfkit'
import { ApplicationDto } from '../app/modules/applications/models/dto/application.dto'
import { FieldDto } from '../app/modules/fields/models/dto/field.dto'
import {
  colors,
  translations,
  textFor,
  ValueLine,
  fieldLines,
  applicationHeader,
  applicationPremises,
  applicationSections,
  displayGroups,
  fieldLabel,
  messageLink,
} from './applicationPresentation'

const pageMargin = 56
const logoWidth = 120
const logoHeight = 60
const contentTop = pageMargin + logoHeight + 12
const contentWidth = 483
const footerHeight = 40
const sectionContentReservation = 150
const screenContentReservation = 90
const screenIndent = 10
const fieldIndent = 20
const groupPadding = 8
const truncateText = (
  document: PDFKit.PDFDocument,
  text: string,
  maxWidth: number,
) => {
  if (document.widthOfString(text) <= maxWidth) return text

  const suffix = '...'
  let truncated = text
  while (
    truncated.length > 0 &&
    document.widthOfString(`${truncated}${suffix}`) > maxWidth
  ) {
    truncated = truncated.slice(0, -1)
  }

  return `${truncated}${suffix}`
}
const drawPageChrome = (
  document: PDFKit.PDFDocument,
  locale: Locale,
  page: number,
  logo?: Buffer,
) => {
  const { width, height } = document.page
  const footerTop = height - pageMargin - footerHeight
  const { x, y } = document
  const pageNumber = `${textFor(translations.page, locale)} ${page}`

  document.save()
  document.fillColor(colors.muted).font('Helvetica').fontSize(9)
  if (page === 1) {
    if (logo) {
      document.image(logo, width - pageMargin - logoWidth, pageMargin, {
        fit: [logoWidth, logoHeight],
        align: 'right',
      })
    }
  }
  document.text(
    pageNumber,
    pageMargin + contentWidth - document.widthOfString(pageNumber),
    footerTop,
  )
  document.restore()
  document.x = x
  document.y = y
}

const ensureSpace = (document: PDFKit.PDFDocument, height: number) => {
  if (document.y + height <= document.page.height - pageMargin - footerHeight) {
    return
  }
  document.addPage()
}
type FieldBlock = { height: number; draw: () => void }

const fieldBounds = (group?: FieldBlock[]) => {
  const inset = group ? groupPadding : 0
  return {
    left: pageMargin + fieldIndent + inset,
    width: contentWidth - fieldIndent - 2 * inset,
  }
}

const drawBlock = (
  document: PDFKit.PDFDocument,
  group: FieldBlock[] | undefined,
  height: number,
  draw: () => void,
) => {
  if (group) {
    group.push({ height, draw })
    return
  }
  ensureSpace(document, height)
  draw()
}

const drawRepeatedGroup = (
  document: PDFKit.PDFDocument,
  blocks: FieldBlock[],
  groupNumber: number,
) => {
  const { left, width } = fieldBounds()
  const topPadding = 21
  const pageHeight =
    document.page.height - pageMargin - footerHeight - contentTop
  let start = 0
  while (start < blocks.length) {
    let height = topPadding + blocks[start].height
    let end = start + 1
    while (end < blocks.length && height + blocks[end].height <= pageHeight) {
      height += blocks[end].height
      end++
    }
    ensureSpace(document, height)
    const top = document.y
    document.roundedRect(left, top, width, height, 6).stroke(colors.border)
    document
      .fillColor(colors.muted)
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(`${groupNumber}.`, left + groupPadding, top + 7)
    document.y = top + topPadding
    for (const block of blocks.slice(start, end)) block.draw()
    document.y += 8
    start = end
  }
}

type InlineText = ReturnType<typeof parseInformationLinks>

const inlineTextForMeasurement = (parts: InlineText) =>
  parts.map(({ text }) => text).join('')

const drawInlineText = (
  document: PDFKit.PDFDocument,
  parts: InlineText,
  left: number,
  top: number,
  width: number,
) => {
  document.fillColor(colors.ink)
  if (!parts.some(({ href }) => href)) {
    document.text(inlineTextForMeasurement(parts), left, top, { width })
    return
  }

  const fragments = parts.flatMap(({ text, href }) =>
    (text.match(/[^\r\n]*(?:\r\n|\r|\n)|[^\r\n]+/g) ?? []).map((text) => ({
      text,
      href,
    })),
  )
  fragments.forEach(({ text, href }, index) => {
    document.text(text, left, index === 0 ? top : document.y, {
      width,
      continued: index < fragments.length - 1 && !/[\r\n]$/.test(text),
      // @ts-expect-error PDFKit requires null to clear a continued link; undefined inherits it.
      link: href ?? null,
      underline: !!href,
    })
  })
}

const drawValue = (
  document: PDFKit.PDFDocument,
  label: string | InlineText,
  value: string,
  showLabel: boolean,
  hasValue: boolean,
  valueLines?: ValueLine[],
  group?: FieldBlock[],
) => {
  const { left, width } = fieldBounds(group)
  const indent = 12
  const valueLeft = left + 16 + indent
  const valueWidth = width - 32 - indent
  const labelParts = typeof label === 'string' ? [{ text: label }] : label
  const labelText = inlineTextForMeasurement(labelParts)
  const labelHeight = showLabel
    ? document
        .font('Helvetica-Bold')
        .fontSize(10)
        .heightOfString(labelText, {
          width: width - 32,
        }) + 6
    : 0
  document.fontSize(11)
  const valueHeight = valueLines
    ? valueLines.reduce((height, line) => {
        const prefixWidth = document
          .font('Helvetica-Bold')
          .widthOfString(line.prefix)
        return (
          height +
          document.font('Helvetica').heightOfString(line.text || ' ', {
            width: valueWidth,
            indent: prefixWidth,
          })
        )
      }, 0)
    : document.font('Helvetica').heightOfString(value, { width: valueWidth })
  const blockHeight = Math.max(42, labelHeight + valueHeight + 28)

  drawBlock(document, group, blockHeight + 8, () => {
    const top = document.y
    document
      .roundedRect(left, top, width, blockHeight, 4)
      .fillAndStroke(colors.surface, colors.border)

    let textTop = top + 14
    if (showLabel) {
      document.font('Helvetica-Bold').fontSize(10)
      drawInlineText(document, labelParts, left + 16, textTop, width - 32)
      textTop += labelHeight
    }

    document
      .fillColor(hasValue ? colors.ink : colors.muted)
      .font('Helvetica')
      .fontSize(11)
    if (valueLines) {
      document.y = textTop
      for (const line of valueLines) {
        if (line.prefix) {
          document
            .font('Helvetica-Bold')
            .text(line.prefix, valueLeft, document.y, {
              width: valueWidth,
              continued: true,
            })
          document.font('Helvetica').text(line.text, { continued: false })
        } else {
          document
            .font('Helvetica')
            .text(line.text || ' ', valueLeft, document.y, {
              width: valueWidth,
            })
        }
      }
    } else {
      document.text(value, valueLeft, textTop, {
        width: valueWidth,
      })
    }
    document.y = top + blockHeight + 8
  })
}

type MessageLink = { label: string; url: string }

const drawMessage = (
  document: PDFKit.PDFDocument,
  header: string,
  description: string,
  {
    link,
    spacingBefore = 10,
    spacingAfter = 14,
    group,
    linkHeader = false,
  }: {
    link?: MessageLink
    spacingBefore?: number
    spacingAfter?: number
    group?: FieldBlock[]
    linkHeader?: boolean
  } = {},
) => {
  if (!header && !description && !link) return

  const bounds = fieldBounds(group)
  const left = bounds.left + 6
  const textOptions = { width: bounds.width - 6 }
  const headerParts: InlineText = linkHeader
    ? parseInformationText(header)
    : [{ text: header }]
  const headerText = inlineTextForMeasurement(headerParts)
  const headerHeight = header
    ? document
        .font('Helvetica-Bold')
        .fontSize(12)
        .heightOfString(headerText, textOptions) + 6
    : 0
  const parts = parseInformationLinks(description)
  const descriptionHeight = description
    ? document
        .font('Helvetica')
        .fontSize(11)
        .heightOfString(inlineTextForMeasurement(parts), textOptions)
    : 0
  const linkHeight = link
    ? document
        .font('Helvetica')
        .fontSize(11)
        .heightOfString(link.label, textOptions) +
      (header || description ? 6 : 0)
    : 0
  const height =
    headerHeight + descriptionHeight + linkHeight + spacingBefore + spacingAfter
  drawBlock(document, group, height, () => {
    document.y += spacingBefore
    document.fillColor(colors.ink)
    if (header) {
      document.font('Helvetica-Bold').fontSize(12)
      drawInlineText(document, headerParts, left, document.y, textOptions.width)
      document.y += 6
    }
    if (description) {
      document.font('Helvetica').fontSize(11)
      drawInlineText(document, parts, left, document.y, textOptions.width)
    }
    if (link) {
      if (header || description) document.y += 6
      document.font('Helvetica').fontSize(11)
      drawInlineText(
        document,
        [{ text: link.label, href: link.url }],
        left,
        document.y,
        textOptions.width,
      )
    }
    document.y += spacingAfter
  })
}

const drawField = (
  document: PDFKit.PDFDocument,
  field: FieldDto,
  showLabel: boolean,
  locale: Locale,
  informationText: string,
  checkboxListTitle = '',
  group?: FieldBlock[],
  populatedCheckbox = false,
) => {
  if (field.fieldType === FieldTypesEnum.MESSAGE) {
    drawMessage(document, textFor(field.name, locale), informationText, {
      link: messageLink(field, locale),
    })
    return
  }

  if (field.fieldType !== FieldTypesEnum.APPLICANT && informationText.trim()) {
    drawMessage(document, '', informationText, { spacingAfter: 8, group })
  }
  if (checkboxListTitle) {
    drawMessage(document, checkboxListTitle, '', {
      spacingBefore: informationText.trim() ? 0 : 10,
      spacingAfter: 0,
      group,
      linkHeader: true,
    })
  }
  const lines = fieldLines(field, locale)
  const label = showLabel
    ? fieldLabel(field, locale, populatedCheckbox)
    : field.fieldType === FieldTypesEnum.APPLICANT
    ? partyRole(
        field.values?.[0]?.json,
        field.fieldSettings?.applicantType,
        locale,
      )
    : ''
  drawValue(
    document,
    label,
    lines.map((line) => `${line.prefix}${line.text}`).join('\n') ||
      textFor(translations.noAnswer, locale),
    showLabel || !!label,
    lines.length > 0,
    lines.some((line) => line.prefix) ? lines : undefined,
    group,
  )
}

const drawScreenHeading = (
  document: PDFKit.PDFDocument,
  name: string,
  firstInSection: boolean,
) => {
  if (!name) return

  const padding = 12
  ensureSpace(document, screenContentReservation)
  if (!firstInSection) document.moveDown(0.4)
  const top = document.y
  document
    .roundedRect(
      pageMargin + screenIndent,
      top,
      contentWidth - screenIndent,
      30,
      4,
    )
    .fillAndStroke(colors.accentMinimal, colors.accentSoft)
    .fillColor(colors.ink)
    .font('Helvetica-Bold')
    .fontSize(12)
    .text(name, pageMargin + screenIndent + padding, top + 9, {
      width: contentWidth - screenIndent - 2 * padding,
    })
  document.y = top + 38
}

export const buildApplicationPdf = (
  application: ApplicationDto,
  locale: Locale = 'is',
  logo?: Buffer,
): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const { title, organizationName, receivedAt } = applicationHeader(
      application,
      locale,
    )
    const document = new PDFDocument({
      margins: {
        top: contentTop,
        right: pageMargin,
        bottom: pageMargin,
        left: pageMargin,
      },
      size: 'A4',
    })
    const chunks: Buffer[] = []
    let page = 1

    document.on('data', (chunk) => chunks.push(chunk))
    document.on('end', () => resolve(Buffer.concat(chunks)))
    document.on('error', reject)
    document.on('pageAdded', () => {
      page += 1
      drawPageChrome(document, locale, page, logo)
    })

    document.info.Title = title
    drawPageChrome(document, locale, page, logo)
    const headerIndent = 4
    const headerLeft = pageMargin + headerIndent
    const headerOptions = {
      width: contentWidth - headerIndent,
      align: 'left' as const,
    }
    document
      .fillColor(colors.title)
      .font('Helvetica-Bold')
      .fontSize(21)
      .text(title, headerLeft, document.y, headerOptions)
    document.moveDown(0.45)
    document.fillColor(colors.muted).font('Helvetica').fontSize(11)
    document.text(
      truncateText(document, organizationName || title, headerOptions.width),
      headerLeft,
      document.y,
      headerOptions,
    )
    if (receivedAt) {
      document.text(
        `${textFor(translations.received, locale)}: ${receivedAt}`,
        headerLeft,
        document.y,
        headerOptions,
      )
    }
    const premises = applicationPremises(application, locale)
    if (premises) {
      ensureSpace(document, sectionContentReservation)
      document.moveDown(1.2)
      const top = document.y
      document
        .roundedRect(pageMargin, top, contentWidth, 32, 4)
        .fill(colors.sectionHeader)
        .fillColor(colors.ink)
        .font('Helvetica-Bold')
        .fontSize(14)
        .text(premises.name, pageMargin + 14, top + 9, {
          width: contentWidth - 28,
        })
      document.y = top + 40

      drawScreenHeading(
        document,
        textFor(translations.premisesIntroduction, locale),
        true,
      )
      for (const premise of premises.values) {
        drawMessage(
          document,
          textFor(premise.title, locale),
          textFor(premise.description, locale),
        )
      }
      drawValue(
        document,
        textFor(translations.premisesAgreement, locale),
        premises.agreement,
        true,
        true,
      )
    }

    for (const section of applicationSections(application)) {
      ensureSpace(document, sectionContentReservation)
      document.moveDown(1.2)
      const top = document.y
      document
        .roundedRect(pageMargin, top, contentWidth, 32, 4)
        .fill(colors.sectionHeader)
        .fillColor(colors.ink)
        .font('Helvetica-Bold')
        .fontSize(14)
        .text(textFor(section.name, locale), pageMargin + 14, top + 9, {
          width: contentWidth - 28,
        })
      document.y = top + 40

      let firstInSection = true
      const isParties = section.sectionType === SectionTypes.PARTIES
      for (const screen of section.screens ?? []) {
        if (screen.isHidden) continue
        drawScreenHeading(
          document,
          (isParties && partyScreenName(screen.fields, locale)) ||
            textFor(screen.name, locale),
          firstInSection,
        )
        firstInSection = false

        const showLabel = !isParties
        for (const { number, fields } of displayGroups(
          screen,
          application,
          locale,
        )) {
          const blocks: FieldBlock[] = []
          for (const {
            item,
            listTitle,
            informationText,
            populatedCheckbox,
          } of fields) {
            drawField(
              document,
              item,
              showLabel,
              locale,
              informationText,
              showLabel ? listTitle : '',
              number === undefined ? undefined : blocks,
              populatedCheckbox,
            )
          }
          if (number !== undefined) drawRepeatedGroup(document, blocks, number)
        }
      }
    }

    document
      .fillColor(colors.muted)
      .font('Helvetica')
      .fontSize(9)
      .text(
        `${textFor(translations.applicationNumber, locale)}: ${
          application.id ?? ''
        }`,
        pageMargin,
        document.page.height - pageMargin - footerHeight,
        { width: contentWidth, lineBreak: false },
      )
    document.end()
  })
