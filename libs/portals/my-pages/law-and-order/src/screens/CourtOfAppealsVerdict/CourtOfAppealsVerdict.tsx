import {
  LawAndOrderAppealDecision,
  LawAndOrderItemType,
} from '@island.is/api/schema'
import { Box, Button, Divider, toast } from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  DOMSMALARADUNEYTID_SLUG,
  InfoLine,
  IntroWrapper,
  LinkResolver,
  m,
  Modal,
} from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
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

  const { data, loading, error, refetch } = useGetCourtOfAppealsVerdictQuery({
    variables: { input: { caseId: id }, locale: lang },
    skip: !id,
  })
  const verdict = data?.lawAndOrderCourtOfAppealsVerdict
  const courtCasePath = LawAndOrderPaths.CourtCaseDetail.replace(':id', id)

  const [submitDecision, { loading: postLoading, data: postData }] =
    useSubmitCourtOfAppealsVerdictAppealDecisionMutation()
  const posted = postData?.lawAndOrderCourtOfAppealsVerdictPost

  const appealDecision = posted?.appealDecision ?? verdict?.appealDecision
  const canAppeal = posted?.canAppeal ?? verdict?.canAppeal
  const radioButtonGroup = verdict?.groups?.find((group) =>
    group.items?.some((item) => item.type === LawAndOrderItemType.RadioButton),
  )

  const handleSubmit = async (
    values: Record<string, unknown>,
  ): Promise<boolean> => {
    const choice = Object.values(values)[0] as LawAndOrderAppealDecision

    try {
      const response = await submitDecision({
        variables: { locale: lang, input: { caseId: id, choice } },
      })
      if (response.data?.lawAndOrderCourtOfAppealsVerdictPost?.appealDecision) {
        toast.success(formatMessage(messages.registrationCompleted))
        setDecisionPopUp(false)
        refetch()
        return true
      }
    } catch {
      // handled below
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
      desktopContentSpan="10/12"
    >
      {!loading && verdict && (
        <Box marginTop={3} display="flex" flexWrap="wrap">
          <LinkResolver href={courtCasePath}>
            <Button
              as="span"
              unfocusable
              colorScheme="default"
              preTextIcon="arrowBack"
              preTextIconType="outline"
              size="default"
              variant="utility"
            >
              {formatMessage(messages.goBackToCourtCase)}
            </Button>
          </LinkResolver>
        </Box>
      )}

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
              <>
                <InfoLine
                  loading={loading}
                  label={messages.verdictAppealDecision}
                  content={formatMessage(
                    appealDecision === LawAndOrderAppealDecision.POSTPONE
                      ? messages.postpone
                      : messages.appeal,
                  )}
                  labelColumnSpan={['1/1', '5/12']}
                  valueColumnSpan={['1/1', '5/12']}
                  buttonColumnSpan={['1/1', '2/12']}
                  button={{
                    type: 'action',
                    variant: 'text',
                    label: messages.change,
                    icon: 'pencil',
                    action: () => setDecisionPopUp(true),
                    disabled: postLoading,
                    tooltip: formatMessage(messages.verdictAppealDecisionInfo),
                  }}
                />
                <Divider />
              </>
            ) : null
          }
        />
      )}

      {decisionPopUp && radioButtonGroup && (
        <Modal
          id="court-of-appeals-verdict-pop-up"
          onCloseModal={() => setDecisionPopUp(false)}
        >
          <AppealForm
            popUp
            group={radioButtonGroup}
            appealDecision={appealDecision}
            loading={postLoading}
            onFormSubmit={handleSubmit}
          />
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
