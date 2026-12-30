import { FormSystemField } from '@island.is/api/schema'
import { Box, Checkbox, Divider } from '@island.is/island-ui/core'
import { useContext, useState } from 'react'
import { ControlContext } from '../../../../../context/ControlContext'
import { getFieldBySettings } from '../../../../../lib/utils/getField'
import type { ApplicantNames } from '../useApplicantNames'
import { RelevantParty } from './RelevantParty'

interface Props {
  groupApplicantTypes: string[]
  label: string
  formApplicantFields: FormSystemField[]
  applicantNames: ApplicantNames
  handleCheckboxChange: (types: string[], checked: boolean) => Promise<void>
}

export const PartyType = ({
  groupApplicantTypes,
  label,
  formApplicantFields,
  applicantNames,
  handleCheckboxChange,
}: Props) => {
  const { applicantTypes, control } = useContext(ControlContext)
  const { isReadOnly } = control
  const [isUpdating, setIsUpdating] = useState(false)

  const getApplicantType = (type: string) => {
    return applicantTypes?.find((applicantType) => applicantType?.id === type)
  }

  const isGroupChecked = groupApplicantTypes.some((type) =>
    Boolean(getFieldBySettings('applicantType', type, formApplicantFields)),
  )

  return (
    <>
      <Divider />
      <Box paddingTop={4}>
        <Checkbox
          label={label}
          disabled={isReadOnly || isUpdating}
          checked={isGroupChecked}
          onChange={async (e) => {
            setIsUpdating(true)
            try {
              await handleCheckboxChange(groupApplicantTypes, e.target.checked)
            } finally {
              setIsUpdating(false)
            }
          }}
        ></Checkbox>
      </Box>
      {isGroupChecked && (
        <>
          {groupApplicantTypes.map((type) => {
            const applicantType = getApplicantType(type)
            const relevantApplicant = getFieldBySettings(
              'applicantType',
              type,
              formApplicantFields,
            )
            if (!applicantType || !relevantApplicant) return null
            return (
              <RelevantParty
                key={relevantApplicant.id}
                applicantType={applicantType}
                relevantApplicant={relevantApplicant}
                applicantNames={applicantNames}
              />
            )
          })}
        </>
      )}
    </>
  )
}
