import { useParams } from 'react-router-dom'

import { useLocale, useNamespaces } from '@island.is/localization'
import {
  DOMSMALARADUNEYTID_SLUG,
  IntroWrapper,
  LinkButton,
  m,
} from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'

import InfoLines from '../../components/VerdictInfoLines/VerdictInfoLines'
import { messages } from '../../lib/messages'
import { LawAndOrderPaths } from '../../lib/paths'
import { useGetCourtCaseQuery } from './CourtCaseDetail.generated'

type UseParams = {
  id: string
}

const CourtCaseDetail = () => {
  useNamespaces('sp.law-and-order')
  const { formatMessage, lang } = useLocale()

  const { id } = useParams() as UseParams
  const { data, error, loading } = useGetCourtCaseQuery({
    variables: {
      input: {
        id,
      },
      locale: lang,
    },
  })

  const courtCase = data?.lawAndOrderCourtCaseDetail

  const hasVerdict = courtCase?.data?.hasVerdict
  const hasVerdictBeenServed = courtCase?.data?.hasVerdictBeenServed
  const hasSubpoenaBeenServed = courtCase?.data?.hasSubpoenaBeenServed

  return (
    <IntroWrapper
      loading={loading}
      title={
        courtCase?.data?.caseNumberTitle ??
        formatMessage(messages.courtCaseNumberNotRegistered)
      }
      intro={messages.courtCasesDescription}
      serviceProvider={{
        slug: DOMSMALARADUNEYTID_SLUG,
        tooltip: formatMessage(m.domsmalaraduneytidTooltip),
      }}
      buttonGroup={
        hasSubpoenaBeenServed || hasVerdict
          ? {
              actions: [
                hasSubpoenaBeenServed && (
                  <LinkButton
                    key="subpoena"
                    to={LawAndOrderPaths.SubpoenaDetail.replace(
                      ':id',
                      id?.toString() || '',
                    )}
                    text={formatMessage(messages.seeSubpoena)}
                    icon="receipt"
                    variant="utility"
                    size="default"
                  />
                ),
                hasVerdict && (
                  <LinkButton
                    key="verdict"
                    to={
                      hasVerdictBeenServed
                        ? LawAndOrderPaths.VerdictDetail.replace(
                            ':id',
                            courtCase?.data?.id?.toString() || '',
                          )
                        : formatMessage(messages.mailboxLink)
                    }
                    text={
                      hasVerdictBeenServed
                        ? formatMessage(messages.verdict)
                        : formatMessage(messages.openVerdictInMailbox)
                    }
                    icon="receipt"
                    variant="utility"
                    size="default"
                  />
                ),
              ],
            }
          : undefined
      }
      desktopContentSpan="10/12"
    >
      {error && !loading && <Problem error={error} noBorder={false} />}
      {!error && courtCase && courtCase?.data?.groups && (
        <InfoLines groups={courtCase?.data?.groups} loading={loading} />
      )}

      {!loading &&
        !error &&
        courtCase?.data &&
        courtCase?.data?.groups?.length === 0 && (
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
export default CourtCaseDetail
