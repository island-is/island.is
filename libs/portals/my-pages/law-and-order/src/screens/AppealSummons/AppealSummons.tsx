import {
  AlertMessage,
  Box,
  Button,
  Divider,
  SkeletonLoader,
  Text,
} from '@island.is/island-ui/core'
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
import { Navigate, useParams } from 'react-router-dom'
import AppealSummonsChoices from '../../components/AppealSummonsChoices/AppealSummonsChoices'
import InfoLines from '../../components/VerdictInfoLines/VerdictInfoLines'
import { appealSummonsRoleMessages } from '../../lib/appealSummonsRoleMessages'
import { messages } from '../../lib/messages'
import { LawAndOrderPaths } from '../../lib/paths'
import { useGetAppealSummonsQuery } from './AppealSummons.generated'

type UseParams = {
  id: string
}

const AppealSummons = () => {
  useNamespaces('sp.law-and-order')
  const { formatMessage, lang } = useLocale()
  const { id } = useParams() as UseParams
  const [choicePopUp, setChoicePopUp] = useState(false)

  const { data, error, loading, refetch } = useGetAppealSummonsQuery({
    variables: { input: { caseId: id }, locale: lang },
  })
  const summons = data?.lawAndOrderAppealSummons
  const courtCasePath = LawAndOrderPaths.CourtCaseDetail.replace(':id', id)

  if (summons && !summons.hasBeenServed) {
    return <Navigate to={courtCasePath} />
  }

  return (
    <IntroWrapper
      loading={loading}
      title={formatMessage(m.appealSummons)}
      intro={summons?.description ?? ''}
      serviceProvider={{
        slug: DOMSMALARADUNEYTID_SLUG,
        tooltip: formatMessage(m.domsmalaraduneytidTooltip),
      }}
      desktopContentSpan="10/12"
    >
      {!loading && summons?.confirmation && (
        <Box marginTop={4}>
          <AlertMessage type="success" message={summons.confirmation} />
        </Box>
      )}

      {loading && <SkeletonLoader space={2} repeat={4} height={24} />}

      {!loading && summons && (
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

      {summons?.groups?.length ? (
        <>
          <InfoLines groups={summons.groups} loading={loading} />

          {summons.hasChosen && (
            <>
              <Box paddingTop={1} />
              <InfoLine
                loading={loading}
                label={appealSummonsRoleMessages[summons.role].title}
                content={summons.chosenLawyer ?? ''}
                labelColumnSpan={['1/1', '5/12']}
                valueColumnSpan={['1/1', '5/12']}
                buttonColumnSpan={['1/1', '2/12']}
                button={{
                  type: 'action',
                  variant: 'text',
                  label: messages.change,
                  icon: summons.canEditChoice ? 'pencil' : undefined,
                  action: () => setChoicePopUp(true),
                  disabled: !summons.canEditChoice,
                  tooltip: summons.canEditChoice
                    ? undefined
                    : summons.courtContactInfo ?? '',
                }}
              />
              <Box paddingBottom={1} />
              <Divider />
            </>
          )}

          {summons.information && (
            <Box paddingRight={[0, 0, 24]} marginTop={5}>
              <Text>{summons.information}</Text>
            </Box>
          )}

          {!summons.hasChosen && summons.canEditChoice === false && (
            <Box paddingRight={[0, 0, 24]} marginTop={5}>
              <Text>{summons.courtContactInfo}</Text>
            </Box>
          )}

          {!summons.hasChosen && summons.canEditChoice !== false && (
            <AppealSummonsChoices
              caseId={id}
              role={summons.role}
              refetch={refetch}
            />
          )}

          {choicePopUp && (
            <Modal
              id="appeal-summons-pop-up"
              onCloseModal={() => setChoicePopUp(false)}
            >
              <AppealSummonsChoices
                caseId={id}
                role={summons.role}
                choice={summons.choice ?? undefined}
                popUp={{ setPopUp: setChoicePopUp }}
                refetch={refetch}
              />
            </Modal>
          )}
        </>
      ) : null}

      {!loading && !error && summons === null && (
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

export default AppealSummons
