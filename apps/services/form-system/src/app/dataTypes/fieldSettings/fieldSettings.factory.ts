import {
  FieldTypesEnum,
  supportsReadonlyPopulation,
} from '@island.is/form-system/shared'
import defaults from 'lodash/defaults'
import pick from 'lodash/pick'
import zipObject from 'lodash/zipObject'
import { FieldSettings } from './fieldSettings.model'

export class FieldSettingsFactory {
  static getDefaultSettings(type: string) {
    const settings = new FieldSettings()
    if (type === FieldTypesEnum.FILE) {
      settings.maxFiles = 1
      settings.fileTypes = '.pdf'
      settings.fileMaxSize = 10485760
    }
    return this.getClass(type, settings)
  }

  static getClass(type: string, fieldSettings: FieldSettings | undefined) {
    if (!fieldSettings) {
      return undefined
    }
    let keys: string[] = ['zendeskIsCustomField', 'zendeskCustomFieldId']
    if (typeof fieldSettings.shouldPopulate === 'boolean') {
      keys.push('shouldPopulate')
    }
    if (
      fieldSettings.shouldPopulate &&
      supportsReadonlyPopulation(type) &&
      typeof fieldSettings.isReadonly === 'boolean'
    ) {
      keys.push('isReadonly')
    }
    if (fieldSettings.inputFieldIds) {
      keys.push('inputFieldIds')
    }
    switch (type) {
      case FieldTypesEnum.TEXTBOX:
        keys = ['minLength', 'maxLength', 'isLarge', ...keys]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.NUMBERBOX:
        keys = [
          'minValue',
          'maxValue',
          'minLength',
          'maxLength',
          'isDecimal',
          ...keys,
        ]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.MESSAGE:
        keys = ['hasLink', 'url', 'buttonText', ...keys]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.DATE_PICKER:
        keys = [
          'minDate',
          'maxDate',
          'minDateDaysFromToday',
          'maxDateDaysFromToday',
          ...keys,
        ]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.DROPDOWN_LIST:
        keys = [
          'listType',
          'zendeskTicketFieldId',
          'zendeskCustomObjectKey',
          'dataSourceUrl',
          ...keys,
        ]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.RADIO_BUTTONS:
        keys = ['isSingleColumn', ...keys]
        return this.pickSettings(
          {
            ...fieldSettings,
            isSingleColumn: fieldSettings.isSingleColumn ?? false,
          },
          keys,
        )
      case FieldTypesEnum.ISK_NUMBERBOX:
        keys = ['minAmount', 'maxAmount', ...keys]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.ISK_SUMBOX:
        keys = ['fieldsToSum', ...keys]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.PROPERTY_NUMBER:
        keys = ['hasPropertyInput', 'hasPropertyList', ...keys]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.FILE:
        keys = ['fileTypes', 'fileMaxSize', 'maxFiles', ...keys]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.TIME_INPUT:
        keys = ['timeInterval', ...keys]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.BANK_ACCOUNT:
        keys = ['fetchBankAccountFromMyPages', ...keys]
        return this.pickSettings(
          {
            ...fieldSettings,
            fetchBankAccountFromMyPages:
              fieldSettings.fetchBankAccountFromMyPages ?? true,
          },
          keys,
        )
      case FieldTypesEnum.HOMESTAY_OVERVIEW:
        keys = ['year', ...keys]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.APPLICANT:
        keys = [
          'applicantType',
          'isAddressRequired',
          'isPhoneRequired',
          'isEmailRequired',
          'fetchEmailFromMyPages',
          ...keys,
        ]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.CHECKBOX:
        return this.pickSettings(
          {
            ...fieldSettings,
            isCheckboxGroup: fieldSettings.isCheckboxGroup ?? false,
            requireAllCheckboxes: fieldSettings.requireAllCheckboxes ?? false,
          },
          [
            'isLarge',
            'subLabel',
            'isCheckboxGroup',
            'requireAllCheckboxes',
            ...keys,
          ],
        )
      case FieldTypesEnum.NATIONAL_ID: {
        keys = ['showAddress', ...keys]
        return this.pickSettings(fieldSettings, keys)
      }
      case FieldTypesEnum.PAYMENT:
        keys = [
          'chargeItemCode',
          'chargeItemName',
          'chargeType',
          'performingOrgID',
          'priceAmount',
          'paymentQuantityId',
        ]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.PAYMENT_QUANTITY:
        keys = ['minValue', 'maxValue', 'isDropdown', ...keys]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.ASSETS:
        keys = ['assetType', 'isDropdown', ...keys]
        return this.pickSettings(fieldSettings, keys)
      case FieldTypesEnum.FAMILY:
      case FieldTypesEnum.CHILD:
        keys = ['familyType', ...keys]
        return this.pickSettings(fieldSettings, keys)
      default:
        return this.pickSettings(fieldSettings, keys)
    }
  }

  private static pickSettings = (
    obj: FieldSettings,
    keys: string[],
    defaultValue = null,
  ): FieldSettings => {
    return defaults(
      pick(obj, keys),
      zipObject(keys, Array(keys.length).fill(defaultValue)),
    ) as FieldSettings
  }
}
