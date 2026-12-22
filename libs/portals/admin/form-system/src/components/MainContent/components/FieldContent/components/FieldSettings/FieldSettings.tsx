import { FormSystemField } from '@island.is/api/schema'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import { useContext } from 'react'
import { ControlContext } from '../../../../../../context/ControlContext'
import { CheckboxSettings } from './components/CheckboxSettings'
import { FamilySettings } from './components/FamilySettings'
import { IskSettings } from './components/IskSettings'
import { ListSettings } from './components/ListSettings'
import { MessageWithLinkSettings } from './components/MessageWithLinkSettings'
import { NationalIdSettings } from './components/NationalIdSettings'
import { NumberSettings } from './components/NumberSettings'
import { PaymentFieldSettings } from './components/PaymentFieldSettings'
import { TextFieldSettings } from './components/TextFieldSettings'
import { FileUploadSettings } from './components/UploadSettings'
import { AssetsSettings } from './components/AssetsSettings'
import { RegistrationSettings } from './components/RegistrationSettings'

interface Props {
  isPredeterminedDropdown: boolean
  onDropdownModeChange: (isPredetermined: boolean) => void
}

export const FieldSettings = ({
  isPredeterminedDropdown,
  onDropdownModeChange,
}: Props) => {
  const { control } = useContext(ControlContext)
  const currentItem = control.activeItem.data as FormSystemField

  return (
    <>
      {currentItem.fieldType === FieldTypesEnum.MESSAGE && (
        <MessageWithLinkSettings />
      )}
      {currentItem.fieldType === FieldTypesEnum.FILE && <FileUploadSettings />}
      {currentItem.fieldType === FieldTypesEnum.TEXTBOX && (
        <TextFieldSettings />
      )}
      {currentItem.fieldType === FieldTypesEnum.NUMBERBOX && <NumberSettings />}
      {currentItem.fieldType === FieldTypesEnum.ISK_SUMBOX && <IskSettings />}
      {currentItem.fieldType === FieldTypesEnum.DROPDOWN_LIST && (
        <ListSettings
          dropdownMode={{
            isPredetermined: isPredeterminedDropdown,
            onChange: onDropdownModeChange,
          }}
        />
      )}
      {currentItem.fieldType === FieldTypesEnum.RADIO_BUTTONS && (
        <ListSettings />
      )}
      {currentItem.fieldType === FieldTypesEnum.CHECKBOX && (
        <CheckboxSettings />
      )}
      {currentItem.fieldType === FieldTypesEnum.PAYMENT_QUANTITY && (
        <PaymentFieldSettings />
      )}
      {currentItem.fieldType === FieldTypesEnum.ASSETS && <AssetsSettings />}
      {currentItem.fieldType === FieldTypesEnum.FAMILY && <FamilySettings />}
      {currentItem.fieldType === FieldTypesEnum.NATIONAL_ID && (
        <NationalIdSettings />
      )}
      {currentItem.fieldType === FieldTypesEnum.REGISTRATION && (
        <RegistrationSettings />
      )}
    </>
  )
}
