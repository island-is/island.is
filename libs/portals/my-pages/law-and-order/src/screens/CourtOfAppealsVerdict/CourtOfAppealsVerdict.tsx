import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'

import {
  LawAndOrderAppealDecision,
  LawAndOrderItemType,
} from '@island.is/api/schema'
import { Box, Divider, toast } from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  DOMSMALARADUNEYTID_SLUG,
  InfoLine,
  IntroWrapper,
  LinkButton,
  m,
  Modal,
} from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'

import { AppealForm } from '../../components/VerdictInfoLines/AppealForm'
import VerdictInfoLines from '../../components/VerdictInfoLines/VerdictInfoLines'
import { messages } from '../../lib/messages'
import { LawAndOrderPaths } from '../../lib/paths'
import {
  useGetCourtOfAppealsVerdictQuery,
  useSubmitCourtOfAppealsVerdictAppealDecisionMutation,
} from './CourtOfAppealsVerdict.generated'

type UseParams = {
  id: string
}

const CourtOfAppealsVerdict = () => {
  useNamespaces('sp.law-and-order')
  const { formatMessage, lang } = useLocale()
  const { id } = useParams() as UseParams
  const [decisionPopUp, setDecisionPopUp] = useState(false)
  const changeButtonRef = useRef<HTMLButtonElement>(null)

  const { data, loading, error, refetch } = useGetCourtOfAppealsVerdictQuery({
    variables: { input: { caseId: id }, locale: lang },
    skip: !id,
  })
  const verdict = data?.lawAndOrderCourtOfAppealsVerdict
  const courtCasePath = LawAndOrderPaths.CourtCaseDetail.replace(':id', id)

  const [
    submitDecision,
    { loading: postLoading, data: postData },
  ] = useSubmitCourtOfAppealsVerdictAppealDecisionMutation()
  const posted = postData?.lawAndOrderCourtOfAppealsVerdictPost

  const appealDecision = posted?.appealDecision ?? verdict?.appealDecision
  const canAppeal = posted?.canAppeal ?? verdict?.canAppeal
  const radioButtonGroup = verdict?.groups?.find((group) =>
    group.items?.some((item) => item.type === LawAndOrderItemType.RadioButton),
  )

  const submittedDecision = posted?.appealDecision

  useEffect(() => {
    if (!submittedDecision) return
    // The text Button is a span that only gets its tabindex in a second render
    const timeout = setTimeout(() => changeButtonRef.current?.focus(), 0)
    return () => clearTimeout(timeout)
  }, [submittedDecision])

  const handleSubmit = async (
    values: Record<string, unknown>,
  ): Promise<boolean> => {
    const choice = Object.values(values)[0] as LawAndOrderAppealDecision

    const response = await submitDecision({
      variables: { locale: lang, input: { caseId: id, choice } },
    }).catch(() => null)

    if (response?.data?.lawAndOrderCourtOfAppealsVerdictPost?.appealDecision) {
      toast.success(formatMessage(messages.registrationCompleted))
      setDecisionPopUp(false)
      refetch()
      return true
    }
    toast.error(formatMessage(messages.registrationError))
    return false
  }

  const hasDecision =
    canAppeal &&
    appealDecision !== undefined &&
    appealDecision !== LawAndOrderAppealDecision.NO_ANSWER

  return (
    <IntroWrapper
      loading={loading}
      title={
        verdict?.title ?? formatMessage(messages.courtCaseNumberNotRegistered)
      }
      intro={messages.verdictDescription}
      serviceProvider={{
        slug: DOMSMALARADUNEYTID_SLUG,
        tooltip: formatMessage(m.domsmalaraduneytidTooltip),
      }}
      buttonGroup={
        verdict
          ? {
              actions: [
                <LinkButton
                  key="back"
                  to={courtCasePath}
                  text={formatMessage(messages.goBackToCourtCase)}
                  preTextIcon="arrowBack"
                  preTextIconType="outline"
                  variant="utility"
                />,
              ],
            }
          : undefined
      }
      desktopContentSpan="10/12"
    >
      {error && !loading && <Problem error={error} noBorder={false} />}

      {!error && verdict?.groups && (
        <VerdictInfoLines
          groups={verdict.groups}
          appealDecision={
            canAppeal
              ? appealDecision ?? LawAndOrderAppealDecision.POSTPONE
              : undefined
          }
          loading={loading}
          onFormSubmit={handleSubmit}
          formSubmitMessage={formatMessage(messages.verdictAppealDecisionInfo)}
          formLoading={postLoading}
          modalOpen={decisionPopUp}
          extraInfoLine={
            hasDecision ? (
              <Box>
                <InfoLine
                  loading={loading}
                  label={messages.verdictAppealDecision}
                  content={formatMessage(
                    appealDecision === LawAndOrderAppealDecision.POSTPONE
                      ? messages.postpone
                      : messages.appeal,
                  )}
                  labelColumnSpan={['1/1', '5/12']}
                  valueColumnSpan={['1/1', '4/12']}
                  buttonColumnSpan={['1/1', '3/12']}
                  button={{
                    type: 'action',
                    ref: changeButtonRef,
                    variant: 'text',
                    label: messages.change,
                    icon: 'pencil',
                    action: () => setDecisionPopUp(true),
                    disabled: postLoading,
                    tooltip: formatMessage(messages.verdictAppealDecisionInfo),
                  }}
                />
                <Divider />
              </Box>
            ) : null
          }
        />
      )}

      {radioButtonGroup && (
        <Modal
          id="court-of-appeals-verdict-pop-up"
          label={
            radioButtonGroup.label ??
            formatMessage(messages.verdictAppealDecision)
          }
          initialVisibility={false}
          isVisible={decisionPopUp}
          onCloseModal={() => setDecisionPopUp(false)}
        >
          {decisionPopUp && (
            <AppealForm
              popUp
              group={radioButtonGroup}
              appealDecision={appealDecision}
              loading={postLoading}
              onFormSubmit={handleSubmit}
            />
          )}
        </Modal>
      )}

      {!loading && !error && (!verdict || verdict.groups?.length === 0) && (
        <Problem
          type="no_data"
          noBorder={false}
          title={formatMessage(m.noData)}
          message={formatMessage(m.noDataFoundDetail)}
          imgSrc="./assets/images/sofa.svg"
        />
      )}
    </IntroWrapper>
  )
}

export default CourtOfAppealsVerdict
