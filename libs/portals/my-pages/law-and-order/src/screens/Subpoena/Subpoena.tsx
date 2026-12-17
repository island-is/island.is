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
import { isDefined } from '@island.is/shared/utils'

import DefenderChoices from '../../components/DefenderChoices/DefenderChoices'
import InfoLines from '../../components/VerdictInfoLines/VerdictInfoLines'
import { messages } from '../../lib/messages'
import { LawAndOrderPaths } from '../../lib/paths'
import { useGetSubpoenaQuery } from './Subpoena.generated'

type UseParams = {
  id: string
}

const Subpoena = () => {
  useNamespaces('sp.law-and-order')
  const { formatMessage, lang } = useLocale()
  const { id } = useParams() as UseParams

  const { data, error, loading, refetch } = useGetSubpoenaQuery({
    variables: {
      input: {
        id,
      },
      locale: lang,
    },
  })

  const subpoena = data?.lawAndOrderSubpoena

  const [defenderPopUp, setDefenderPopUp] = useState<boolean>(false)

  if (
    subpoena?.data &&
    (!isDefined(subpoena.data.hasBeenServed) ||
      subpoena.data.hasBeenServed === false)
  ) {
    return <Navigate to={LawAndOrderPaths.CourtCaseDetail.replace(':id', id)} />
  }

  return (
    <IntroWrapper
      loading={loading}
      title={formatMessage(messages.subpoena)}
      introComponent={
        subpoena?.texts?.description || subpoena?.texts?.confirmation ? (
          <Stack space={5}>
            {subpoena?.texts?.description ? (
              <Text>{subpoena.texts.description}</Text>
            ) : null}
            {subpoena?.texts?.confirmation ? (
              <AlertMessage
                type="success"
                message={subpoena.texts.confirmation}
              />
            ) : null}
          </Stack>
        ) : undefined
      }
      serviceProvider={{
        slug: DOMSMALARADUNEYTID_SLUG,
        tooltip: formatMessage(m.domsmalaraduneytidTooltip),
      }}
      buttonGroup={
        subpoena?.data
          ? {
              actions: [
                <LinkButton
                  key="back"
                  to={LawAndOrderPaths.CourtCaseDetail.replace(':id', id)}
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

      {subpoena?.data?.groups?.length && (
        <>
          <InfoLines groups={subpoena.data.groups} loading={loading} />
          {subpoena.data.hasChosen && isDefined(subpoena?.data.defenderChoice) && (
            <>
              <InfoLine
                loading={loading}
                label={messages.chooseDefenderTitle}
                content={subpoena.data.chosenDefender ?? ''}
                paddingY={3}
                paddingBottom={2}
                labelColumnSpan={['1/1', '5/12']}
                valueColumnSpan={['1/1', '4/12']}
                buttonColumnSpan={['1/1', '3/12']}
                button={{
                  type: 'action',
                  variant: 'text',
                  label: messages.change,
                  icon: subpoena.data.canEditDefenderChoice
                    ? 'pencil'
                    : undefined,
                  action: () => {
                    setDefenderPopUp(true)
                  },
                  disabled: subpoena.data.canEditDefenderChoice === false,
                  tooltip: subpoena.data.canEditDefenderChoice
                    ? undefined
                    : subpoena.data.courtContactInfo ?? '',
                }}
              />
              <Divider />
            </>
          )}
          <Box paddingRight={[0, 0, 24]} marginTop={6}>
            <Text marginBottom={2}>
              {subpoena.texts?.information ??
                formatMessage(messages.subpoenaInfoText)}
            </Text>
            <Text>
              {subpoena.texts?.deadline ??
                formatMessage(messages.subpoenaInfoText2)}
            </Text>
          </Box>

          {!loading && subpoena.data.hasChosen === false && (
            <DefenderChoices
              id={id}
              refetch={refetch}
              choice={subpoena.data.defaultChoice}
            />
          )}

          <Modal
            id="defender-pop-up"
            label={formatMessage(messages.chooseDefenderTitle)}
            initialVisibility={false}
            isVisible={defenderPopUp}
            onCloseModal={() => setDefenderPopUp(false)}
          >
            {defenderPopUp && (
              <DefenderChoices
                popUp={{ setPopUp: setDefenderPopUp }}
                id={id}
                refetch={refetch}
                choice={subpoena.data.defenderChoice}
              />
            )}
          </Modal>
        </>
      )}
      {!loading && !error && subpoena === null && (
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

export default Subpoena
