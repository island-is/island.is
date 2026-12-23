import {
  FormSystemField,
  FormSystemFieldType,
  FormSystemForm,
  FormSystemFormApplicant,
  FormSystemFormCertificationType,
  FormSystemListType,
} from '@island.is/api/schema'
import {
  GoogleTranslation,
  UpdateFormResponse,
} from '@island.is/form-system/shared'
import { Maybe } from 'graphql/jsutils/Maybe'
import { Dispatch, SetStateAction, createContext } from 'react'
import { ControlAction, ControlState } from '../hooks/controlReducer'
import {
  ActiveItem,
  NavbarSelectStatus,
  OpenComponents,
} from '../lib/utils/interfaces'

export interface IControlContext {
  control: ControlState
  controlDispatch: Dispatch<ControlAction>
  certificationTypes:
    | Maybe<Maybe<FormSystemFormCertificationType>[]>
    | undefined
  fieldTypes: Maybe<Maybe<FormSystemFieldType>[]> | undefined
  listTypes: Maybe<Maybe<FormSystemListType>[]> | undefined
  submissionUrls: string[]
  organizationDelegations: string[]
  setOrganizationDelegations: Dispatch<SetStateAction<string[]>>
  setSubmissionUrls: Dispatch<React.SetStateAction<string[]>>
  submissionUrlInput: string
  setSubmissionUrlInput: Dispatch<string>
  isSwitchingSubmissionService: boolean
  setIsSwitchingSubmissionService: Dispatch<boolean>
  setInSettings: Dispatch<boolean>
  inSettings: boolean
  updateActiveItem: (updatedActiveItem?: ActiveItem) => void
  queueItemSave: (id: string, save: () => Promise<void>) => Promise<void>
  getField: (fieldId: string) => FormSystemField | undefined
  focus: string
  setFocus: Dispatch<string>
  updateDnD: (updatedForm?: FormSystemForm) => void
  selectStatus: NavbarSelectStatus
  setSelectStatus: Dispatch<NavbarSelectStatus>
  applicantDependencyParent?: string
  setApplicantDependencyParent: Dispatch<string | undefined>
  selectedApplicantDependencyParent?: string
  setSelectedApplicantDependencyParent: Dispatch<string | undefined>
  setInListBuilder: Dispatch<SetStateAction<boolean>>
  inListBuilder: boolean
  formUpdate: (updatedForm?: FormSystemForm) => Promise<UpdateFormResponse>
  applicantTypes: Maybe<Maybe<FormSystemFormApplicant>[]> | undefined
  getTranslation: (text: string) => Promise<GoogleTranslation>
  openComponents: OpenComponents
  setOpenComponents: Dispatch<SetStateAction<OpenComponents>>
}

export const ControlContext = createContext<IControlContext>({
  control: {} as ControlState,
  controlDispatch: function (_value: unknown): void {
    throw new Error('Function not implemented.')
  },
  certificationTypes: [] as Maybe<Maybe<FormSystemFormCertificationType>[]>,
  fieldTypes: [] as Maybe<Maybe<FormSystemFieldType>[]>,
  listTypes: [] as Maybe<Maybe<FormSystemListType>[]>,
  submissionUrls: [] as string[],
  setInSettings: function (_value: boolean): void {
    throw new Error('Function not implemented.')
  },
  inSettings: false,
  organizationDelegations: [] as string[],
  setOrganizationDelegations: function (
    _value: SetStateAction<string[]>,
  ): void {
    throw new Error('Function not implemented.')
  },
  updateActiveItem: function (_updatedActiveItem?: ActiveItem): void {
    throw new Error('Function not implemented.')
  },
  queueItemSave: function (
    _id: string,
    _save: () => Promise<void>,
  ): Promise<void> {
    throw new Error('Function not implemented.')
  },
  getField: function (_fieldId: string): FormSystemField | undefined {
    throw new Error('Function not implemented.')
  },
  focus: '',
  setFocus: function (_value: string): void {
    throw new Error('Function not implemented.')
  },
  updateDnD: function (_updatedForm?: FormSystemForm): void {
    throw new Error('Function not implemented.')
  },
  setSubmissionUrls: function (_value: React.SetStateAction<string[]>): void {
    throw new Error('Function not implemented.')
  },
  submissionUrlInput: '',
  setSubmissionUrlInput: function (_value: string): void {
    throw new Error('Function not implemented.')
  },
  isSwitchingSubmissionService: false,
  setIsSwitchingSubmissionService: function (_value: boolean): void {
    throw new Error('Function not implemented.')
  },
  selectStatus: NavbarSelectStatus.OFF,
  setSelectStatus: function (_value: NavbarSelectStatus): void {
    throw new Error('Function not implemented.')
  },
  setApplicantDependencyParent: function (_value: string | undefined): void {
    throw new Error('Function not implemented.')
  },
  setSelectedApplicantDependencyParent: function (
    _value: string | undefined,
  ): void {
    throw new Error('Function not implemented.')
  },
  setInListBuilder: function (_value: SetStateAction<boolean>): void {
    throw new Error('Function not implemented.')
  },
  inListBuilder: false,
  formUpdate: function (): Promise<UpdateFormResponse> {
    throw new Error('Function not implemented.')
  },
  applicantTypes: [] as Maybe<Maybe<FormSystemFormApplicant>[]>,
  getTranslation: function (_text: string): Promise<GoogleTranslation> {
    throw new Error('Function not implemented.')
  },
  openComponents: { sections: [], screens: [] },
  setOpenComponents: function (_value: SetStateAction<OpenComponents>): void {
    throw new Error('Function not implemented.')
  },
})
