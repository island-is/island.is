import type { FC } from 'react'
import { useContext } from 'react'

import { Box, RadioButton } from '@island.is/island-ui/core'
import { getDefendantVerdictAppealDecisionLabel } from '@island.is/judicial-system/formatters'
import { informationForDefendantMap } from '@island.is/judicial-system/types'
import {
  BlueBox,
  CheckboxList,
  FormContext,
  SectionHeading,
} from '@island.is/judicial-system-web/src/components'
import RadioGroup from '@island.is/judicial-system-web/src/components/RadioGroup/RadioGroup'
import type {
  AppealVerdict,
  Defendant,
  InformationForDefendant,
  UpdateAppealVerdictInput,
} from '@island.is/judicial-system-web/src/graphql/schema'
import {
  ServiceRequirement,
  VerdictAppealDecision,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { stack } from '@island.is/judicial-system-web/src/utils/styles/recipes.css'

import {
  applyAppealVerdictUpdate,
  getAppealVerdict,
  isAppealVerdictWithPolice,
  mergeAppealVerdict,
} from './AppealVerdictServiceRequirement.logic'
import { strings } from './AppealVerdictServiceRequirement.strings'

interface Props {
  defendants: Defendant[]
  disabled: boolean
  updateAppealVerdict: (
    input: UpdateAppealVerdictInput,
  ) => Promise<AppealVerdict | undefined>
}

const AppealVerdictServiceRequirement: FC<Props> = ({
  defendants,
  disabled,
  updateAppealVerdict,
}) => {
  const { workingCase, setWorkingCase } = useContext(FormContext)

  // Same pattern as district-court DefendantServiceRequirement: patch the
  // working case immediately, then persist. Controls stay enabled so the list
  // does not flash grey while the request is in flight.
  const save = (
    input: Omit<UpdateAppealVerdictInput, 'caseId'> & { defendantId: string },
  ) => {
    setWorkingCase((previous) => applyAppealVerdictUpdate(previous, input))

    void updateAppealVerdict({
      caseId: workingCase.id,
      ...input,
    }).then((appealVerdict) => {
      if (appealVerdict) {
        setWorkingCase((previous) =>
          mergeAppealVerdict(previous, appealVerdict),
        )
      }
    })
  }

  const informationCheckboxes = Array.from(
    informationForDefendantMap.entries(),
  ).map(([value, { label, detail }]) => ({
    value,
    title: label.is,
    info: detail,
  }))

  return (
    <Box component="section">
      <SectionHeading title={strings.title} required />
      <div className={stack({ gap: 3 })}>
        {defendants.map((defendant) => {
          const appealVerdict = getAppealVerdict(defendant)
          const serviceRequirement = appealVerdict?.serviceRequirement
          const isDisabled = disabled || isAppealVerdictWithPolice(defendant)
          const radioName = `defendant-${defendant.id}-appeal-verdict-service-requirement`

          return (
            <BlueBox
              key={defendant.id}
              className={stack({ gap: 3 })}
              dataTestId="appealVerdictServiceRequirement"
            >
              <div className={stack({ gap: 2 })}>
                <SectionHeading
                  title={defendant.name || ''}
                  marginBottom={0}
                  heading="h4"
                />
                <RadioButton
                  id={`${radioName}-not-applicable`}
                  name={radioName}
                  checked={
                    serviceRequirement === ServiceRequirement.NOT_APPLICABLE
                  }
                  disabled={isDisabled}
                  onChange={() =>
                    save({
                      defendantId: defendant.id,
                      serviceRequirement: ServiceRequirement.NOT_APPLICABLE,
                    })
                  }
                  large
                  backgroundColor="white"
                  label={strings.notApplicable}
                />
                <RadioButton
                  id={`${radioName}-required`}
                  name={radioName}
                  checked={serviceRequirement === ServiceRequirement.REQUIRED}
                  disabled={isDisabled}
                  onChange={() =>
                    save({
                      defendantId: defendant.id,
                      serviceRequirement: ServiceRequirement.REQUIRED,
                    })
                  }
                  large
                  backgroundColor="white"
                  label={strings.required}
                />
                <RadioButton
                  id={`${radioName}-not-required`}
                  name={radioName}
                  checked={
                    serviceRequirement === ServiceRequirement.NOT_REQUIRED
                  }
                  disabled={isDisabled}
                  onChange={() =>
                    save({
                      defendantId: defendant.id,
                      serviceRequirement: ServiceRequirement.NOT_REQUIRED,
                    })
                  }
                  large
                  backgroundColor="white"
                  label={strings.notRequired}
                />
              </div>
              {serviceRequirement === ServiceRequirement.NOT_APPLICABLE && (
                <div>
                  <SectionHeading
                    heading="h4"
                    title={strings.appealDecisionTitle}
                    marginBottom={2}
                    required
                  />
                  <RadioGroup legend={strings.appealDecisionTitle} hideLegend>
                    {[
                      VerdictAppealDecision.ACCEPT,
                      VerdictAppealDecision.POSTPONE,
                    ].map((decision) => (
                      <RadioButton
                        key={decision}
                        id={`defendant-${defendant.id}-appeal-verdict-decision-${decision}`}
                        name={`defendant-${defendant.id}-appeal-verdict-decision`}
                        checked={appealVerdict?.appealDecision === decision}
                        disabled={isDisabled}
                        onChange={() =>
                          save({
                            defendantId: defendant.id,
                            appealDecision: decision,
                          })
                        }
                        large
                        backgroundColor="white"
                        label={getDefendantVerdictAppealDecisionLabel(decision)}
                      />
                    ))}
                  </RadioGroup>
                </div>
              )}
              {serviceRequirement === ServiceRequirement.REQUIRED && (
                <Box>
                  <SectionHeading
                    title={strings.informationTitle}
                    heading="h4"
                    description={strings.informationDescription}
                  />
                  <CheckboxList
                    blueBox={false}
                    fullWidth
                    checkboxes={informationCheckboxes.map((checkbox) => {
                      const selected: InformationForDefendant[] =
                        appealVerdict?.serviceInformationForDefendant ?? []

                      return {
                        // Defendant id stays stable across create; appealVerdict.id
                        // appears later and would remount the checkboxes.
                        id: `${defendant.id}-${checkbox.value}`,
                        title: checkbox.title,
                        info: checkbox.info,
                        checked: selected.includes(checkbox.value),
                        disabled: isDisabled,
                        onChange: (checked: boolean) =>
                          save({
                            defendantId: defendant.id,
                            serviceInformationForDefendant: checked
                              ? [...selected, checkbox.value]
                              : selected.filter(
                                  (item) => item !== checkbox.value,
                                ),
                          }),
                      }
                    })}
                  />
                </Box>
              )}
            </BlueBox>
          )
        })}
      </div>
    </Box>
  )
}

export default AppealVerdictServiceRequirement
