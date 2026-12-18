import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'

import {
  AlertMessage,
  Box,
  Divider,
  Stack,
  Text,
} from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  CardLoader,
  DOMSMALARADUNEYTID_SLUG,
  InfoLine,
  IntroWrapper,
  LinkButton,
  m,
  Modal,
} from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'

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
      introComponent={
        summons?.description || summons?.confirmation ? (
          <Stack space={5}>
            {summons?.description ? <Text>{summons.description}</Text> : null}
            {summons?.confirmation ? (
              <AlertMessage type="success" message={summons.confirmation} />
            ) : null}
          </Stack>
        ) : undefined
      }
      serviceProvider={{
        slug: DOMSMALARADUNEYTID_SLUG,
        tooltip: formatMessage(m.domsmalaraduneytidTooltip),
      }}
      buttonGroup={
        summons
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
      {loading && !error && (
        <Box width="full">
          <CardLoader />
        </Box>
      )}

      {error && !loading && <Problem error={error} noBorder={false} />}

      {summons?.groups?.length ? (
        <>
          <InfoLines groups={summons.groups} loading={loading} />

          {summons.hasChosen && (
            <>
              <InfoLine
                loading={loading}
                label={appealSummonsRoleMessages[summons.role].title}
                content={summons.chosenLawyer ?? ''}
                paddingY={3}
                paddingBottom={2}
                labelColumnSpan={['1/1', '5/12']}
                valueColumnSpan={['1/1', '4/12']}
                buttonColumnSpan={['1/1', '3/12']}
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
              <Divider />
            </>
          )}

          {summons.information && (
            <Box paddingRight={[0, 0, 24]} marginTop={6}>
              <Text>{summons.information}</Text>
            </Box>
          )}

          {!summons.hasChosen && summons.canEditChoice === false && (
            <Box paddingRight={[0, 0, 24]} marginTop={6}>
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

          <Modal
            id="appeal-summons-pop-up"
            label={formatMessage(appealSummonsRoleMessages[summons.role].title)}
            initialVisibility={false}
            isVisible={choicePopUp}
            onCloseModal={() => setChoicePopUp(false)}
          >
            {choicePopUp && (
              <AppealSummonsChoices
                caseId={id}
                role={summons.role}
                choice={summons.choice ?? undefined}
                popUp={{ setPopUp: setChoicePopUp }}
                refetch={refetch}
              />
            )}
          </Modal>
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
