import { FormSystemForm } from '@island.is/api/schema'
import { FieldTypesEnum, SectionTypes } from '@island.is/form-system/enums'
import { m } from '@island.is/form-system/ui'
import {
  Box,
  FocusableBox,
  Text,
  ToggleSwitchCheckbox,
} from '@island.is/island-ui/core'
import { theme } from '@island.is/island-ui/theme'
import { useContext, useEffect, useId } from 'react'
import { useIntl } from 'react-intl'
import { Tab, TabList, TabPanel, useTabState } from 'reakit/Tab'
import { ControlContext } from '../../../../context/ControlContext'
import {
  applicantLoginOptions,
  applicantTypeGroups,
} from '../../../../lib/utils/applicantTypeGroups'
import { partiesStep } from '../../../../lib/utils/customSections'

export const ApplicantLoginTabs = ({
  form,
  isReadOnly,
}: {
  form: Pick<FormSystemForm, 'fields' | 'screens' | 'sections'>
  isReadOnly?: boolean
}) => {
  const { formatMessage } = useIntl()
  const {
    applicantDependencyParent,
    setApplicantDependencyParent,
    setSelectedApplicantDependencyParent,
  } = useContext(ControlContext)
  const prefix = useId()
  const partiesSectionIds = new Set(
    form.sections?.flatMap((section) =>
      section?.sectionType === SectionTypes.PARTIES ? [section.id] : [],
    ),
  )
  const partiesScreenIds = new Set(
    form.screens?.flatMap((screen) =>
      screen && partiesSectionIds.has(screen.sectionId) ? [screen.id] : [],
    ),
  )
  const applicantTypes = new Set(
    form.fields?.flatMap((field) =>
      field?.fieldType === FieldTypesEnum.APPLICANT &&
      partiesScreenIds.has(field.screenId)
        ? [field.fieldSettings?.applicantType]
        : [],
    ),
  )
  const options = applicantLoginOptions.flatMap(({ id, label }) => {
    const parentProp = applicantTypeGroups[id].find((type) =>
      applicantTypes.has(type),
    )
    return parentProp
      ? [{ id: `${prefix}-${id}`, label: formatMessage(m[label]), parentProp }]
      : []
  })
  const { loop, wrap, ...tab } = useTabState({
    selectedId: options[0]?.id,
    orientation: 'vertical',
    loop: true,
  })

  const selectedParent = options.find(
    (option) => option.id === tab.selectedId,
  )?.parentProp
  const connecting =
    !!selectedParent && applicantDependencyParent === selectedParent

  useEffect(() => {
    setSelectedApplicantDependencyParent(selectedParent)
    return () => setSelectedApplicantDependencyParent(undefined)
  }, [selectedParent, setSelectedApplicantDependencyParent])

  useEffect(() => {
    if (applicantDependencyParent && !connecting) {
      setApplicantDependencyParent(undefined)
    }
  }, [applicantDependencyParent, connecting, setApplicantDependencyParent])

  useEffect(
    () => () => setApplicantDependencyParent(undefined),
    [setApplicantDependencyParent],
  )

  if (!options.length) return null

  return (
    <>
      <TabList
        {...tab}
        wrap={wrap}
        aria-label={partiesStep.name?.is ?? ''}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: theme.spacing[1],
        }}
      >
        {options.map(({ id, label }) => (
          <FocusableBox
            {...tab}
            component={Tab}
            type="button"
            key={id}
            id={id}
            borderRadius="standard"
            background={id === tab.selectedId ? 'blue200' : 'blue100'}
            paddingX={2}
            paddingY={1}
          >
            <Text
              variant="small"
              fontWeight={id === tab.selectedId ? 'semiBold' : 'regular'}
            >
              {label}
            </Text>
          </FocusableBox>
        ))}
      </TabList>
      {options.map(({ id }) => (
        <TabPanel {...tab} key={id} tabId={id} />
      ))}
      <Box marginTop={4}>
        <ToggleSwitchCheckbox
          name="connectApplicants"
          label={formatMessage(m.connect)}
          checked={connecting}
          disabled={isReadOnly || !selectedParent}
          onChange={(checked) =>
            setApplicantDependencyParent(checked ? selectedParent : undefined)
          }
        />
      </Box>
    </>
  )
}
