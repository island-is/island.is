import { Field, ObjectType, ID, Int } from '@nestjs/graphql'
import graphqlTypeJson from 'graphql-type-json'

@ObjectType()
export class ApplicationTranslationGql {
  @Field(() => ID)
  id!: string

  @Field()
  namespace!: string

  @Field()
  messageKey!: string

  @Field()
  valueIs!: string

  @Field(() => String, { nullable: true })
  valueEn?: string | null

  @Field(() => String, { nullable: true })
  defaultMessage?: string | null

  @Field(() => String, { nullable: true })
  draftValueIs?: string | null

  @Field(() => String, { nullable: true })
  draftValueEn?: string | null

  @Field()
  created!: string

  @Field()
  modified!: string
}

@ObjectType()
export class GoogleTranslateResultGql {
  @Field(() => [String])
  translations!: string[]
}

@ObjectType()
export class MessageDescriptorGql {
  @Field()
  id!: string

  @Field(() => String, { nullable: true })
  defaultMessage?: string

  @Field(() => String, { nullable: true })
  description?: string
}

@ObjectType()
export class ValidationMessageDescriptorGql {
  @Field()
  id!: string

  @Field(() => String, { nullable: true })
  defaultMessage?: string

  @Field(() => String, { nullable: true })
  description?: string

  @Field()
  fieldPath!: string
}

@ObjectType()
export class RadioOptionIntrospectionGql {
  @Field()
  value!: string

  @Field(() => String, { nullable: true })
  labelMessageId?: string | null

  @Field(() => String, { nullable: true })
  labelDefaultMessage?: string | null
}

@ObjectType()
export class SubmitActionIntrospectionGql {
  @Field()
  event!: string

  @Field(() => String, { nullable: true })
  labelMessageId?: string | null

  @Field(() => String, { nullable: true })
  labelDefaultMessage?: string | null

  @Field()
  buttonType!: string
}

@ObjectType()
export class StaticTableSummaryRowGql {
  @Field(() => MessageDescriptorGql)
  label!: MessageDescriptorGql

  @Field(() => MessageDescriptorGql)
  value!: MessageDescriptorGql
}

@ObjectType()
export class PaymentChargeOverviewIntrospectionGql {
  @Field(() => MessageDescriptorGql, { nullable: true })
  forPaymentLabel?: MessageDescriptorGql | null

  @Field(() => String, { nullable: true })
  forPaymentLabelVariant?: string | null

  @Field(() => MessageDescriptorGql, { nullable: true })
  totalLabel?: MessageDescriptorGql | null

  @Field(() => MessageDescriptorGql, { nullable: true })
  additionalSummaryLabel?: MessageDescriptorGql | null

  @Field(() => MessageDescriptorGql, { nullable: true })
  unitPriceLabel?: MessageDescriptorGql | null

  @Field(() => MessageDescriptorGql, { nullable: true })
  quantityLabel?: MessageDescriptorGql | null

  @Field(() => MessageDescriptorGql, { nullable: true })
  quantityUnitLabel?: MessageDescriptorGql | null

  @Field(() => MessageDescriptorGql, { nullable: true })
  totalPerUnitLabel?: MessageDescriptorGql | null

  @Field(() => Boolean)
  simplifiedList!: boolean
}

@ObjectType()
export class ScreenIntrospectionGql {
  @Field()
  id!: string

  @Field()
  type!: string

  @Field(() => String, { nullable: true })
  component?: string | null

  @Field(() => String, { nullable: true })
  title?: string | null

  @Field(() => String, { nullable: true })
  description?: string | null

  @Field(() => String, { nullable: true })
  pageTitle?: string | null

  @Field(() => String, { nullable: true })
  subTitle?: string | null

  @Field(() => String, { nullable: true })
  subDescription?: string | null

  @Field(() => String, { nullable: true })
  checkboxLabel?: string | null

  @Field(() => String, { nullable: true })
  width?: string | null

  @Field(() => Int, { nullable: true })
  space?: number | null

  @Field(() => graphqlTypeJson, { nullable: true })
  marginTop?: unknown

  @Field(() => graphqlTypeJson, { nullable: true })
  marginBottom?: unknown

  @Field(() => graphqlTypeJson, { nullable: true })
  paddingTop?: unknown

  @Field(() => String, { nullable: true })
  titleVariant?: string | null

  @Field(() => String, { nullable: true })
  displayLabelMessageId?: string | null

  @Field(() => String, { nullable: true })
  displaySuffixMessageId?: string | null

  @Field(() => String, { nullable: true })
  displayLabelStatic?: string | null

  @Field(() => String, { nullable: true })
  displaySuffixStatic?: string | null

  @Field(() => [MessageDescriptorGql])
  messageDescriptors!: MessageDescriptorGql[]

  @Field(() => [RadioOptionIntrospectionGql], { nullable: true })
  radioOptions?: RadioOptionIntrospectionGql[] | null

  @Field(() => Boolean, { nullable: true })
  radioLargeButtons?: boolean | null

  @Field(() => String, { nullable: true })
  radioBackgroundColor?: string | null

  @Field(() => [RadioOptionIntrospectionGql], { nullable: true })
  checkboxOptions?: RadioOptionIntrospectionGql[] | null

  @Field(() => Boolean, { nullable: true })
  checkboxLarge?: boolean | null

  @Field(() => Boolean, { nullable: true })
  checkboxStrong?: boolean | null

  @Field(() => String, { nullable: true })
  checkboxBackgroundColor?: string | null

  @Field(() => Int, { nullable: true })
  checkboxSpacing?: number | null

  @Field(() => String, { nullable: true })
  inputBackgroundColor?: string | null

  @Field(() => String, { nullable: true })
  textFieldVariant?: string | null

  @Field(() => Int, { nullable: true })
  textFieldRows?: number | null

  @Field(() => String, { nullable: true })
  inputPlaceholder?: string | null

  @Field(() => String, { nullable: true })
  imageUrl?: string | null

  @Field(() => String, { nullable: true })
  imageSvgComponentName?: string | null

  @Field(() => String, { nullable: true })
  imageAlt?: string | null

  @Field(() => graphqlTypeJson, { nullable: true })
  imageWidth?: unknown

  @Field(() => graphqlTypeJson, { nullable: true })
  imagePosition?: unknown

  @Field(() => [MessageDescriptorGql], { nullable: true })
  tableRepeaterColumnHeaders?: MessageDescriptorGql[] | null

  @Field(() => String, { nullable: true })
  tableRepeaterFormTitle?: string | null

  @Field(() => String, { nullable: true })
  tableRepeaterAddItemButtonText?: string | null

  @Field(() => String, { nullable: true })
  tableRepeaterCancelButtonText?: string | null

  @Field(() => String, { nullable: true })
  tableRepeaterSaveItemButtonText?: string | null

  @Field(() => String, { nullable: true })
  fieldsRepeaterFormTitle?: string | null

  @Field(() => String, { nullable: true })
  fieldsRepeaterAddItemButtonText?: string | null

  @Field(() => String, { nullable: true })
  fieldsRepeaterRemoveItemButtonText?: string | null

  @Field(() => String, { nullable: true })
  nationalIdWithNameCustomNationalIdLabelText?: string | null

  @Field(() => String, { nullable: true })
  nationalIdWithNameCustomNameLabelText?: string | null

  @Field(() => Boolean, { nullable: true })
  nationalIdWithNameShowPhoneField?: boolean | null

  @Field(() => Boolean, { nullable: true })
  nationalIdWithNameShowEmailField?: boolean | null

  @Field(() => String, { nullable: true })
  nationalIdWithNamePhoneLabelText?: string | null

  @Field(() => String, { nullable: true })
  nationalIdWithNameEmailLabelText?: string | null

  @Field(() => [MessageDescriptorGql], { nullable: true })
  staticTableHeaderDescriptors?: MessageDescriptorGql[] | null

  @Field(() => [MessageDescriptorGql], { nullable: true })
  staticTableRowCellDescriptors?: MessageDescriptorGql[] | null

  @Field(() => Int, { nullable: true })
  staticTableColumnCount?: number | null

  @Field(() => Int, { nullable: true })
  staticTableRowCount?: number | null

  @Field(() => Boolean, { nullable: true })
  staticTableHeaderFromFunction?: boolean | null

  @Field(() => Boolean, { nullable: true })
  staticTableRowsFromFunction?: boolean | null

  @Field(() => String, { nullable: true })
  staticTableTitleVariant?: string | null

  @Field(() => [StaticTableSummaryRowGql], { nullable: true })
  staticTableSummary?: StaticTableSummaryRowGql[] | null

  @Field(() => [MessageDescriptorGql], { nullable: 'itemsAndList' })
  interactiveTableHeaders?: Array<MessageDescriptorGql | null> | null

  @Field(() => [MessageDescriptorGql], { nullable: 'itemsAndList' })
  interactiveTableExpandedHeaders?: Array<MessageDescriptorGql | null> | null

  @Field(() => [MessageDescriptorGql], { nullable: 'itemsAndList' })
  interactiveTableFooter?: Array<MessageDescriptorGql | null> | null

  @Field(() => Boolean, { nullable: true })
  interactiveTableSelectable?: boolean | null

  @Field(() => Int, { nullable: true })
  interactiveTableExpandableColumn?: number | null

  @Field(() => [Int], { nullable: 'itemsAndList' })
  interactiveTableColumnWidths?: Array<number | null> | null

  @Field(() => [Int], { nullable: 'itemsAndList' })
  interactiveTableExpandedColumnWidths?: Array<number | null> | null

  @Field(() => [MessageDescriptorGql], { nullable: 'itemsAndList' })
  stickyFooterLabels?: Array<MessageDescriptorGql | null> | null

  @Field(() => [MessageDescriptorGql], { nullable: 'itemsAndList' })
  stickyFooterValues?: Array<MessageDescriptorGql | null> | null

  @Field(() => [String], { nullable: 'itemsAndList' })
  stickyFooterValueTexts?: Array<string | null> | null

  @Field(() => Int, { nullable: true })
  stickyFooterLabelOffset?: number | null

  @Field(() => Int, { nullable: true })
  stickyFooterLabelMinWidth?: number | null

  @Field(() => PaymentChargeOverviewIntrospectionGql, { nullable: true })
  paymentChargeOverview?: PaymentChargeOverviewIntrospectionGql | null

  @Field(() => String, { nullable: true })
  alertType?: string | null

  @Field(() => String, { nullable: true })
  alertMessage?: string | null

  @Field(() => String, { nullable: true })
  fileUploadHeader?: string | null

  @Field(() => String, { nullable: true })
  fileUploadDescription?: string | null

  @Field(() => String, { nullable: true })
  fileUploadButtonLabel?: string | null

  @Field(() => String, { nullable: true })
  fileUploadIntroduction?: string | null

  @Field(() => String, { nullable: true })
  linkFieldLinkText?: string | null

  @Field(() => String, { nullable: true })
  linkFieldLinkMessageId?: string | null

  @Field(() => String, { nullable: true })
  linkFieldS3KeyText?: string | null

  @Field(() => String, { nullable: true })
  linkFieldS3KeyMessageId?: string | null

  @Field(() => String, { nullable: true })
  linkFieldTitleMessageId?: string | null

  @Field(() => String, { nullable: true })
  linkFieldVariant?: string | null

  @Field(() => String, { nullable: true })
  linkFieldJustifyContent?: string | null

  @Field(() => String, { nullable: true })
  linkFieldIcon?: string | null

  @Field(() => String, { nullable: true })
  linkFieldIconType?: string | null

  @Field(() => String, { nullable: true })
  messageWithLinkUrl?: string | null

  @Field(() => String, { nullable: true })
  messageWithLinkMessageStatic?: string | null

  @Field(() => String, { nullable: true })
  messageWithLinkMessageId?: string | null

  @Field(() => String, { nullable: true })
  messageWithLinkButtonTitleStatic?: string | null

  @Field(() => String, { nullable: true })
  messageWithLinkButtonTitleMessageId?: string | null

  @Field(() => String, { nullable: true })
  messageWithLinkMessageColor?: string | null

  @Field(() => String, { nullable: true })
  submitPlacement?: string | null

  @Field(() => [SubmitActionIntrospectionGql], { nullable: true })
  submitActions?: SubmitActionIntrospectionGql[] | null

  @Field(() => [ScreenIntrospectionGql], { nullable: true })
  children?: ScreenIntrospectionGql[]
}

@ObjectType()
export class SubSectionIntrospectionGql {
  @Field()
  id!: string

  @Field(() => String, { nullable: true })
  title?: string | null

  @Field(() => MessageDescriptorGql, { nullable: true })
  titleMessageDescriptor?: MessageDescriptorGql | null

  @Field(() => [ScreenIntrospectionGql])
  screens!: ScreenIntrospectionGql[]
}

@ObjectType()
export class SectionIntrospectionGql {
  @Field()
  id!: string

  @Field(() => String, { nullable: true })
  title?: string | null

  @Field(() => MessageDescriptorGql, { nullable: true })
  titleMessageDescriptor?: MessageDescriptorGql | null

  @Field(() => [SubSectionIntrospectionGql])
  subSections!: SubSectionIntrospectionGql[]

  @Field(() => [ScreenIntrospectionGql])
  screens!: ScreenIntrospectionGql[]
}

@ObjectType()
export class FormIntrospectionGql {
  @Field()
  id!: string

  @Field(() => String, { nullable: true })
  title?: string | null

  @Field(() => String, { nullable: true })
  logoKey?: string | null

  @Field(() => [SectionIntrospectionGql])
  sections!: SectionIntrospectionGql[]
}

@ObjectType()
export class RoleIntrospectionGql {
  @Field()
  roleId!: string

  @Field(() => FormIntrospectionGql, { nullable: true })
  form?: FormIntrospectionGql | null

  @Field(() => String, { nullable: true })
  formLoadError?: string | null
}

@ObjectType()
export class StateIntrospectionGql {
  @Field()
  stateKey!: string

  @Field()
  stateName!: string

  @Field()
  status!: string

  @Field(() => [RoleIntrospectionGql])
  roles!: RoleIntrospectionGql[]
}

@ObjectType()
export class TemplateIntrospectionGql {
  @Field()
  typeId!: string

  @Field()
  name!: string

  @Field()
  slug!: string

  @Field(() => [String])
  translationNamespaces!: string[]

  @Field(() => [StateIntrospectionGql])
  states!: StateIntrospectionGql[]

  @Field(() => [MessageDescriptorGql])
  allMessageDescriptors!: MessageDescriptorGql[]

  @Field(() => [ValidationMessageDescriptorGql])
  validationMessageDescriptors!: ValidationMessageDescriptorGql[]
}

@ObjectType()
export class TemplateListItemGql {
  @Field()
  typeId!: string

  @Field()
  name!: string

  @Field()
  slug!: string

  @Field(() => [String])
  translationNamespaces!: string[]
}

@ObjectType()
export class SharedTranslationNamespaceListItemGql {
  @Field()
  namespace!: string

  @Field(() => Int)
  usedByCount!: number

  @Field(() => [String])
  usedByTypeIds!: string[]
}

@ObjectType()
export class SharedNamespaceIntrospectionGql {
  @Field()
  namespace!: string

  @Field(() => Int)
  usedByCount!: number

  @Field(() => [String])
  usedByTypeIds!: string[]

  @Field(() => [MessageDescriptorGql])
  messageDescriptors!: MessageDescriptorGql[]
}

@ObjectType()
export class TranslationPublishGql {
  @Field(() => ID, { nullable: true })
  id?: string

  @Field()
  namespace!: string

  @Field()
  publishedAt!: string

  @Field(() => String, { nullable: true })
  publishedByName?: string

  @Field(() => String, { nullable: true })
  onBehalfOfName?: string

  @Field(() => String, { nullable: true })
  rolledBackToPublishedAt?: string

  @Field(() => String, { nullable: true })
  publishedInContentfulByName?: string

  @Field(() => Boolean, { nullable: true })
  publisherNameUnavailable?: boolean
}

@ObjectType()
export class TranslationPublishHistoryGql {
  @Field(() => [TranslationPublishGql])
  items!: TranslationPublishGql[]

  @Field(() => Int, { nullable: true })
  nextSkip?: number
}
