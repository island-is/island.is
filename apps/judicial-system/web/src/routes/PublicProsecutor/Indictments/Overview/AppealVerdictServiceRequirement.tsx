import type { FC } from 'react'
import { useContext, useRef } from 'react'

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
  restoreAppealVerdict,
} from './AppealVerdictServiceRequirement.logic'
import { strings } from './AppealVerdictServiceRequirement.strings'

type UpdateAppealVerdictResult =
  | { kind: 'ok'; appealVerdict: AppealVerdict; superseded?: boolean }
  | { kind: 'fail' }
  | { kind: 'stale' }

interface Props {
  defendants: Defendant[]
  disabled: boolean
  updateAppealVerdict: (
    input: UpdateAppealVerdictInput,
  ) => Promise<UpdateAppealVerdictResult>
}

const isOptimisticAppealVerdictId = (id?: string | null) =>
  Boolean(id?.startsWith('optimistic-'))

const AppealVerdictServiceRequirement: FC<Props> = ({
  defendants,
  disabled,
  updateAppealVerdict,
}) => {
  const { workingCase, setWorkingCase } = useContext(FormContext)
  // Last server-confirmed row per defendant. Failure restores this — never an
  // optimistic in-flight snapshot — so overlapping clicks cannot leave a
  // decision on screen that the backend never stored.
  const confirmedAppealVerdictByDefendantIdRef = useRef(
    new Map<string, AppealVerdict | undefined>(),
  )

  // Optimistic like district-court verdict updates, but saves for one defendant
  // are serialized by the hook so the last choice wins on screen and in the DB.
  const save = async (
    input: Omit<UpdateAppealVerdictInput, 'caseId'> & { defendantId: string },
  ) => {
    setWorkingCase((current) => {
      if (
        !confirmedAppealVerdictByDefendantIdRef.current.has(input.defendantId)
      ) {
        const defendant = current.defendants?.find(
          (row) => row.id === input.defendantId,
        )
        const currentVerdict = defendant
          ? getAppealVerdict(defendant)
          : undefined

        confirmedAppealVerdictByDefendantIdRef.current.set(
          input.defendantId,
          isOptimisticAppealVerdictId(currentVerdict?.id)
            ? undefined
            : currentVerdict,
        )
      }

      return applyAppealVerdictUpdate(current, input)
    })

    const result = await updateAppealVerdict({
      caseId: workingCase.id,
      ...input,
    })

    if (result.kind === 'ok') {
      confirmedAppealVerdictByDefendantIdRef.current.set(
        input.defendantId,
        result.appealVerdict,
      )

      if (!result.superseded) {
        setWorkingCase((current) =>
          mergeAppealVerdict(current, result.appealVerdict),
        )
      }

      return
    }

    if (result.kind === 'fail') {
      const confirmed = confirmedAppealVerdictByDefendantIdRef.current.get(
        input.defendantId,
      )

      setWorkingCase((current) =>
        restoreAppealVerdict(current, input.defendantId, confirmed),
      )
    }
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
                  onChange={() => {
                    void save({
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
                    void save({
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
                    void save({
                      defendantId: defendant.id,
                      serviceRequirement: ServiceRequirement.NOT_REQUIRED,
                    })
                  }}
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
                        onChange={() => {
                          void save({
                            defendantId: defendant.id,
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
                          void save({
                            defendantId: defendant.id,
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
