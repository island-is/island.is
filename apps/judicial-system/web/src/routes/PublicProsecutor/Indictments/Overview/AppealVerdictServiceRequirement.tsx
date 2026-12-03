import type { FC } from 'react'
import { useContext } from 'react'

import { Box, RadioButton } from '@island.is/island-ui/core'
import { getDefendantVerdictAppealDecisionLabel } from '@island.is/judicial-system/formatters'
import { getCourtOfAppealsInformationForDefendantEntries } from '@island.is/judicial-system/types'
import {
  BlueBox,
  CheckboxList,
  FormContext,
  SectionHeading,
} from '@island.is/judicial-system-web/src/components'
import RadioGroup from '@island.is/judicial-system-web/src/components/RadioGroup/RadioGroup'
import { gridRow } from '@island.is/judicial-system-web/src/components/VerdictAppealDecisionChoice/VerdictAppealDecisionChoice.css'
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
import type { UpdateAppealVerdictResult } from '@island.is/judicial-system-web/src/utils/hooks'
import { stack } from '@island.is/judicial-system-web/src/utils/styles/recipes.css'

import {
  applyAppealVerdictUpdate,
  getAppealVerdict,
  isAppealVerdictWithPolice,
  mergeAppealVerdict,
  restoreAppealVerdict,
} from './AppealVerdictServiceRequirement.logic'
import { strings } from './AppealVerdictServiceRequirement.strings'

interface Props {
  defendants: Defendant[]
  disabled: boolean
  updateAppealVerdict: (
    input: UpdateAppealVerdictInput,
  ) => Promise<UpdateAppealVerdictResult>
  seedConfirmedAppealVerdict: (
    defendantId: string,
    appealVerdict: AppealVerdict | undefined,
  ) => void
  getConfirmedAppealVerdict: (defendantId: string) => AppealVerdict | undefined
}

const isOptimisticAppealVerdictId = (id?: string | null) =>
  Boolean(id?.startsWith('optimistic-'))

const AppealVerdictServiceRequirement: FC<Props> = ({
  defendants,
  disabled,
  updateAppealVerdict,
  seedConfirmedAppealVerdict,
  getConfirmedAppealVerdict,
}) => {
  const { workingCase, setWorkingCase } = useContext(FormContext)

  // Optimistic like district-court verdict updates, but saves for one defendant
  // are serialized by the hook so the last choice wins on screen and in the DB.
  // Failure restores the hook's last server-confirmed row (update/send/sync).
  const save = async (
    input: Omit<UpdateAppealVerdictInput, 'caseId'> & { defendantId: string },
  ) => {
    const defendant = workingCase.defendants?.find(
      (row) => row.id === input.defendantId,
    )
    const currentVerdict = defendant ? getAppealVerdict(defendant) : undefined

    seedConfirmedAppealVerdict(
      input.defendantId,
      isOptimisticAppealVerdictId(currentVerdict?.id)
        ? undefined
        : currentVerdict,
    )

    setWorkingCase((current) => applyAppealVerdictUpdate(current, input))

    const result = await updateAppealVerdict({
      caseId: workingCase.id,
      ...input,
    })

    if (result.kind === 'ok') {
      if (!result.superseded) {
        setWorkingCase((current) =>
          mergeAppealVerdict(current, result.appealVerdict),
        )
      }

      return
    }

    if (result.kind === 'fail') {
      setWorkingCase((current) =>
        restoreAppealVerdict(
          current,
          input.defendantId,
          getConfirmedAppealVerdict(input.defendantId),
        ),
      )
    }
  }

  const informationCheckboxes =
    getCourtOfAppealsInformationForDefendantEntries().map(
      ([value, { label, detail }]) => ({
        value,
        title: label.is,
        info: detail,
      }),
    )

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
                <RadioGroup
                  legend={`${strings.title} – ${defendant.name ?? ''}`}
                  hideLegend
                  className={stack({ gap: 2 })}
                >
                  <RadioButton
                    id={`${radioName}-not-applicable`}
                    name={radioName}
                    checked={
                      serviceRequirement === ServiceRequirement.NOT_APPLICABLE
                    }
                    disabled={isDisabled}
                    onChange={() => {
                      save({
                        defendantId: defendant.id,
                        serviceRequirement: ServiceRequirement.NOT_APPLICABLE,
                      })
                    }}
                    large
                    backgroundColor="white"
                    label={strings.notApplicable}
                  />
                  <RadioButton
                    id={`${radioName}-required`}
                    name={radioName}
                    checked={serviceRequirement === ServiceRequirement.REQUIRED}
                    disabled={isDisabled}
                    onChange={() => {
                      save({
                        defendantId: defendant.id,
                        serviceRequirement: ServiceRequirement.REQUIRED,
                      })
                    }}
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
                    onChange={() => {
                      save({
                        defendantId: defendant.id,
                        serviceRequirement: ServiceRequirement.NOT_REQUIRED,
                      })
                    }}
                    large
                    backgroundColor="white"
                    label={strings.notRequired}
                  />
                </RadioGroup>
              </div>
              {serviceRequirement === ServiceRequirement.NOT_APPLICABLE && (
                <div>
                  <SectionHeading
                    heading="h4"
                    title={strings.appealDecisionTitle}
                    marginBottom={2}
                    required
                  />
                  <RadioGroup
                    legend={`${strings.appealDecisionTitle} – ${
                      defendant.name ?? ''
                    }`}
                    hideLegend
                    className={gridRow}
                  >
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
                        onChange={() => {
                          save({
                            defendantId: defendant.id,
                            // Partial field writes still carry the requirement
                            // they assume so a lagged earlier save cannot clear
                            // it on the server.
                            serviceRequirement:
                              ServiceRequirement.NOT_APPLICABLE,
                            appealDecision: decision,
                          })
                        }}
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
                        onChange: (checked: boolean) => {
                          save({
                            defendantId: defendant.id,
                            // Partial field writes still carry the requirement
                            // they assume so a lagged earlier save cannot clear
                            // it on the server.
                            serviceRequirement: ServiceRequirement.REQUIRED,
                            serviceInformationForDefendant: checked
                              ? [...selected, checkbox.value]
                              : selected.filter(
                                  (item) => item !== checkbox.value,
                                ),
                          })
                        },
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
