import { useMutation } from '@apollo/client'
import {
  FormSystemForm,
  FormSystemFormResponse,
  FormSystemSection,
} from '@island.is/api/schema'
import { SectionTypes } from '@island.is/form-system/enums'
import {
  GET_GOOGLE_TRANSLATION,
  UPDATE_FIELD,
  UPDATE_FIELDS_DISPLAY_ORDER,
  UPDATE_FORM,
  UPDATE_SCREEN,
  UPDATE_SCREEN_DISPLAY_ORDER,
  UPDATE_SECTION,
  UPDATE_SECTION_DISPLAY_ORDER,
} from '@island.is/form-system/graphql'
import { GoogleTranslation } from '@island.is/form-system/shared'
import { useUserInfo } from '@island.is/react-spa/bff'
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import { useLocation } from 'react-router-dom'
import { ControlState, controlReducer } from '../hooks/controlReducer'
import { defaultStep } from '../lib/utils/defaultStep'
import { baseSettingsStep } from '../lib/utils/getBaseSettingsSection'
import {
  ActiveItem,
  NavbarSelectStatus,
  OpenComponents,
} from '../lib/utils/interfaces'
import { removeTypename } from '../lib/utils/removeTypename'
import {
  ItemSaveQueue,
  queueItemSaveFn,
  updateActiveItemFn,
} from '../lib/utils/updateActiveItem'
import { updateDnd } from '../lib/utils/updateDnd'
import { updateFormFn } from '../lib/utils/updateFormFn'
import { ControlContext, IControlContext } from './ControlContext'

export const FormProvider: React.FC<{
  children: React.ReactNode
  formBuilder: FormSystemFormResponse
}> = ({ children, formBuilder }) => {
  const [focus, setFocus] = useState<string>('')
  const [inSettings, setInSettings] = useState(
    formBuilder?.form?.name?.is === '',
  )
  const [inListBuilder, setInListBuilder] = useState<boolean>(false)
  const [selectStatus, setSelectStatus] = useState<NavbarSelectStatus>(
    NavbarSelectStatus.OFF,
  )
  const [applicantDependencyParent, setApplicantDependencyParent] =
    useState<string>()
  const [
    selectedApplicantDependencyParent,
    setSelectedApplicantDependencyParent,
  ] = useState<string>()
  const [openComponents, setOpenComponents] = useState<OpenComponents>({
    sections: [],
    screens: [],
  })
  const location = useLocation()
  const isReadOnly = location.state?.readOnly ?? false

  const { fieldTypes, listTypes, certificationTypes, applicantTypes, form } =
    formBuilder
  const initialControl: ControlState = {
    activeItem: {
      type: 'Section',
      data: inSettings
        ? baseSettingsStep
        : removeTypename(form?.sections)?.find(
            (s: FormSystemSection) => s?.sectionType === SectionTypes.INPUT,
          ) ?? defaultStep,
    },
    activeListItem: null,
    form: removeTypename(form) as FormSystemForm,
    organizationNationalId: form?.organizationNationalId ?? '',
    isReadOnly: isReadOnly,
  }
  const [control, controlDispatch] = useReducer(controlReducer, initialControl)
  const controlRef = useRef(control)
  const saveQueue = useRef<ItemSaveQueue>({
    pending: new Map(),
    submissionServiceUrl: initialControl.form.submissionServiceUrl,
  })
  const queueItemSave = useCallback(
    (id: string, save: () => Promise<void>) =>
      queueItemSaveFn(id, save, saveQueue.current),
    [],
  )
  controlRef.current = control
  const getField = useCallback(
    (fieldId: string) =>
      controlRef.current.form.fields?.find((field) => field?.id === fieldId) ??
      undefined,
    [],
  )

  const updateSection = useMutation(UPDATE_SECTION)
  const updateScreen = useMutation(UPDATE_SCREEN)
  const updateField = useMutation(UPDATE_FIELD)
  const [updateSectionDisplayOrder] = useMutation(UPDATE_SECTION_DISPLAY_ORDER)
  const [updateScreenDisplayOrder] = useMutation(UPDATE_SCREEN_DISPLAY_ORDER)
  const [updateFieldDisplayOrder] = useMutation(UPDATE_FIELDS_DISPLAY_ORDER)
  const [updateForm] = useMutation(UPDATE_FORM)
  const [getGoogleTranslation] = useMutation(GET_GOOGLE_TRANSLATION)
  const [selectedUrls, setSelectedUrls] = useState<string[]>([])
  const [submissionUrlInput, setSubmissionUrlInput] = useState<string>('')
  const [
    isSwitchingSubmissionService,
    setIsSwitchingSubmissionService,
  ] = useState(false)
  const [submissionUrls, setSubmissionUrls] = useState<string[]>(
    formBuilder.submissionUrls ? (formBuilder.submissionUrls as string[]) : [],
  )
  const [organizationDelegations, setOrganizationDelegations] = useState<
    string[]
  >(
    formBuilder.organizationDelegations
      ? (formBuilder.organizationDelegations as string[])
      : [],
  )

  const getTranslation = async (text: string): Promise<GoogleTranslation> => {
    try {
      const result = await getGoogleTranslation({
        variables: {
          input: {
            q: text,
          },
        },
      })
      return (
        result.data?.formSystemGoogleTranslation ?? {
          translation: '',
        }
      )
    } catch (error) {
      console.error('Translation error:', error)
      return {
        translation: '',
      }
    }
  }

  const updateActiveItem = useCallback(
    (updatedActiveItem?: ActiveItem) =>
      updateActiveItemFn(
        control.activeItem,
        updateSection,
        updateScreen,
        updateField,
        saveQueue.current,
        updatedActiveItem,
      ),
    [control.activeItem, updateSection, updateScreen, updateField],
  )

  const updateDragAndDrop = useCallback(
    (updatedForm?: FormSystemForm) =>
      updateDnd(
        {
          ...control,
          form: updatedForm ?? control.form,
        },
        updateSectionDisplayOrder,
        updateScreenDisplayOrder,
        updateFieldDisplayOrder,
      ),
    [
      control,
      updateSectionDisplayOrder,
      updateScreenDisplayOrder,
      updateFieldDisplayOrder,
    ],
  )

  const user = useUserInfo()
  const userName = user?.profile?.actor
    ? user?.profile.actor.name
    : user?.profile.name

  const formUpdate = useCallback(
    (updatedForm?: FormSystemForm) => {
      return updateFormFn(
        controlRef.current,
        updateForm,
        updatedForm,
        userName,
        saveQueue.current,
      )
    },
    [updateForm, userName],
  )

  useEffect(() => {
    if (!isReadOnly) {
      formUpdate()
    }
  }, [])

  const context: IControlContext = useMemo(
    () => ({
      control,
      controlDispatch,
      certificationTypes,
      fieldTypes,
      listTypes,
      submissionUrls,
      setSubmissionUrls,
      organizationDelegations,
      setOrganizationDelegations,
      submissionUrlInput,
      setSubmissionUrlInput,
      isSwitchingSubmissionService,
      setIsSwitchingSubmissionService,
      setInSettings,
      inSettings,
      updateActiveItem,
      queueItemSave,
      getField,
      focus,
      setFocus,
      updateDnD: updateDragAndDrop,
      selectStatus,
      setSelectStatus,
      applicantDependencyParent,
      setApplicantDependencyParent,
      selectedApplicantDependencyParent,
      setSelectedApplicantDependencyParent,
      setInListBuilder,
      inListBuilder,
      formUpdate,
      applicantTypes,
      getTranslation,
      selectedUrls,
      setSelectedUrls,
      openComponents,
      setOpenComponents,
    }),
    [
      control,
      controlDispatch,
      queueItemSave,
      getField,
      inListBuilder,
      selectStatus,
      selectedUrls,
      applicantDependencyParent,
      selectedApplicantDependencyParent,
      openComponents,
      organizationDelegations,
      setOrganizationDelegations,
      submissionUrlInput,
      isSwitchingSubmissionService,
    ],
  )
  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return
    // Dev-only logic
    console.debug('[FormProvider] Dev mode', {
      formId: control.form?.id,
      activeItemType: control.activeItem?.type,
      inSettings,
      inListBuilder,
      selectStatus,
      control,
    })
  }, [
    control.form?.id,
    control.activeItem?.type,
    inSettings,
    inListBuilder,
    selectStatus,
    control,
  ])
  return (
    <ControlContext.Provider value={context}>
      {children}
    </ControlContext.Provider>
  )
}
