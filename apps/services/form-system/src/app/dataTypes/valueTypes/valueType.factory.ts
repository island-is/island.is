import {
  AssetTypes,
  FamilyTypes,
  FieldTypesEnum,
} from '@island.is/form-system/shared'
import defaults from 'lodash/defaults'
import pick from 'lodash/pick'
import zipObject from 'lodash/zipObject'
import { ValueType } from './valueType.model'

export class ValueTypeFactory {
  static getClass(
    type: string,
    valueType: ValueType,
    settings?: { assetType?: string | null; familyType?: string | null } | null,
  ) {
    const keys = this.getKeys(type, settings)
    return keys && this.pickSettings(valueType, keys)
  }

  static getKeys(
    type: string,
    settings?: { assetType?: string | null; familyType?: string | null } | null,
  ): (keyof ValueType)[] | undefined {
    switch (type) {
      case FieldTypesEnum.TEXTBOX:
      case FieldTypesEnum.MESSAGE:
        return ['text']
      case FieldTypesEnum.NUMBERBOX:
      case FieldTypesEnum.PAYMENT_QUANTITY:
        return ['number']
      case FieldTypesEnum.HOMESTAY_OVERVIEW:
        return ['year', 'isNullReport', 'months', 'totalAmount', 'totalDays']
      case FieldTypesEnum.HOMESTAY_NUMBER:
        return ['homestayNumber']
      case FieldTypesEnum.CANDIDATE:
        return [
          'nationalId',
          'name',
          'address',
          'postalCode',
          'municipality',
          'jobTitle',
          'altName',
        ]
      case FieldTypesEnum.DATE_PICKER:
        return ['date']
      case FieldTypesEnum.DROPDOWN_LIST:
      case FieldTypesEnum.RADIO_BUTTONS:
        return ['label', 'value']
      case FieldTypesEnum.EMAIL:
        return ['email']
      case FieldTypesEnum.PROPERTY_NUMBER:
      case FieldTypesEnum.REAL_ESTATE:
        return ['propertyNumber', 'address', 'postalCode', 'municipality']
      case FieldTypesEnum.ISK_NUMBERBOX:
      case FieldTypesEnum.ISK_SUMBOX:
        return ['iskNumber']
      case FieldTypesEnum.CHECKBOX:
        return ['checkboxValue', 'value']
      case FieldTypesEnum.PAYER:
      case FieldTypesEnum.NATIONAL_ID_ALL:
      case FieldTypesEnum.CHILD:
        return ['nationalId', 'name']
      case FieldTypesEnum.NATIONAL_ID:
      case FieldTypesEnum.NATIONAL_ID_WITH_ADDRESS:
      case FieldTypesEnum.NATIONAL_ID_ESTATE:
        return ['nationalId', 'name', 'address', 'municipality', 'postalCode']
      case FieldTypesEnum.PHONE_NUMBER:
        return ['phoneNumber']
      case FieldTypesEnum.REGISTRATION:
        // Participant details are read from the registration participants
        return ['participantId']
      case FieldTypesEnum.BANK_ACCOUNT:
        return ['bankAccount']
      case FieldTypesEnum.TIME_INPUT:
        return ['time']
      case FieldTypesEnum.FILE:
        return ['s3Key', 'value']
      case FieldTypesEnum.PAYMENT:
        return ['paymentCode']
      case FieldTypesEnum.APPLICANT:
      case FieldTypesEnum.APPLICANT_INFO:
        return [
          'nationalId',
          'name',
          'address',
          'postalCode',
          'municipality',
          'email',
          'phoneNumber',
          'applicantType',
          'isLoggedInUser',
        ]
      case FieldTypesEnum.VEHICLE:
        return ['registrationNumber', 'model', 'color']
      case FieldTypesEnum.ASSETS:
        if (settings?.assetType === AssetTypes.REAL_ESTATE) {
          return this.getKeys(FieldTypesEnum.REAL_ESTATE)
        }
        if (settings?.assetType === AssetTypes.VEHICLE) {
          return this.getKeys(FieldTypesEnum.VEHICLE)
        }
        return [
          'registrationNumber',
          'model',
          'color',
          'propertyNumber',
          'address',
          'postalCode',
          'municipality',
        ]
      case FieldTypesEnum.FAMILY:
        if (
          settings?.familyType === FamilyTypes.CHILD ||
          settings?.familyType === FamilyTypes.NATIONAL_ID_ESTATE ||
          settings?.familyType === FamilyTypes.APPLICANT_INFO
        ) {
          return this.getKeys(FieldTypesEnum.CHILD)
        }
        return ['nationalId', 'name', 'maritalStatus']
      case FieldTypesEnum.SPOUSE:
        return ['nationalId', 'name', 'maritalStatus']
      default:
        return undefined
    }
  }

  private static pickSettings = (
    obj: ValueType,
    keys: string[],
    defaultValue = null,
  ): ValueType => {
    return defaults(
      pick(obj, keys),
      zipObject(
        keys,
        keys.map((key) => {
          if (key === 'checkboxValue' || key === 'isLoggedInUser') {
            return false
          }
          if (
            key === 'text' ||
            key === 'email' ||
            key === 'iskNumber' ||
            key === 'phoneNumber' ||
            key === 'bankAccount' ||
            key === 'name' ||
            key === 'nationalId' ||
            key === 'address' ||
            key === 'postalCode' ||
            key === 'municipality' ||
            key === 'time' ||
            key === 'model' ||
            key === 'registrationNumber' ||
            key === 'propertyNumber' ||
            key === 'maritalStatus'
          ) {
            return ''
          }
          if (key === 's3Key') {
            return []
          }
          return defaultValue
        }),
      ),
    ) as ValueType
  }
}
