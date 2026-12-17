import {
  AlertMessage,
  Box,
  Button,
  Divider,
  Icon,
  ProblemTemplate,
  Text,
} from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  CardLoader,
  InfoLine,
  IntroWrapper,
  m,
  MMS_SLUG,
} from '@island.is/portals/my-pages/core'
import { Features, useFeatureFlag } from '@island.is/react/feature-flags'
import { sharedMessages } from '@island.is/shared/translations'
import { formatPhoneNumberWithIcelandicCountryCode } from '@island.is/shared/utils'
import { useNavigate } from 'react-router-dom'
import { educationOverviewMessages as om } from '../../lib/messages'
import { EducationPaths } from '../../lib/paths'
import { KeyInfoSection } from '../PrimarySchool/PrimarySchoolOverview/keyInfo/KeyInfoSection'
import { SectionError } from '../PrimarySchool/PrimarySchoolOverview/keyInfo/SectionError'
import { EducationHistory } from './EducationHistory'
import { isHistoryEmpty } from './educationHistory.mapper'
import { EducationQuickLinks } from './EducationQuickLinks'
import { useEducationHistory } from './useEducationHistory'
import { toE164, useOwnContact } from './useOwnContact'

export const EducationOverview = () => {
  useNamespaces(['sp.education-overview', 'sp.education-primary-school'])
  const { formatMessage } = useLocale()
  const navigate = useNavigate()
  const { contact, hasContact, loading, error } = useOwnContact()
  const { value: historyEnabled } = useFeatureFlag(
    Features.isServicePortalEducationHistoryEnabled,
    false,
  )
  const history = useEducationHistory(historyEnabled)
  const showEmptyLanding =
    historyEnabled && !loading && !error && !contact && isHistoryEmpty(history)

  const goToEdit = () => navigate(EducationPaths.EducationOverviewContactEdit)

  const renderContent = () => {
    if (loading) return <CardLoader />
    if (error) return <SectionError error={error} />
    if (!contact) return null

    const phone = toE164(contact.phone ?? '')
    const notRegistered = formatMessage(om.notRegistered)

    return (
      <KeyInfoSection
        title={om.contactTitle}
        action={
          hasContact ? (
            <Button
              variant="text"
              icon="pencil"
              size="small"
              onClick={goToEdit}
              aria-label={formatMessage(om.contactEditTitle)}
            >
              {formatMessage(sharedMessages.edit)}
            </Button>
          ) : undefined
        }
      >
        <Text paddingBottom={2}>{formatMessage(om.contactDescription)}</Text>
        {hasContact ? (
          <>
            <InfoLine
              label={m.telNumber}
              content={
                phone
                  ? formatPhoneNumberWithIcelandicCountryCode(phone)
                  : notRegistered
              }
              paddingY={3}
            />
            <Divider />
            <InfoLine
              label={m.email}
              content={contact.email || notRegistered}
              paddingY={3}
            />
            <Divider />
            <Box
              display="flex"
              alignItems="center"
              columnGap={1}
              paddingTop={3}
            >
              <Icon
                icon="informationCircle"
                type="outline"
                color="blue400"
                size="small"
              />
              <Text variant="small" color="dark400">
                {formatMessage(om.contactSource)}
              </Text>
            </Box>
          </>
        ) : (
          <Box paddingY={2}>
            <AlertMessage
              type="info"
              title={formatMessage(om.registeredTitle)}
              message={formatMessage(om.registeredMessage)}
              action={
                <Button variant="text" size="small" nowrap onClick={goToEdit}>
                  {formatMessage(om.registerButton)}
                </Button>
              }
            />
          </Box>
        )}
      </KeyInfoSection>
    )
  }

  return (
    <IntroWrapper
      title={m.education}
      intro={om.intro}
      serviceProvider={{
        slug: MMS_SLUG,
        tooltip: formatMessage(m.mmsTooltip),
      }}
    >
      {historyEnabled && <EducationQuickLinks />}
      {showEmptyLanding ? (
        <Box marginTop={2}>
          <ProblemTemplate
            variant="error"
            tag={formatMessage(om.noDataTag)}
            title={formatMessage(om.noData)}
            message={formatMessage(om.noDataMessage)}
            imgSrc="./assets/images/hourglass.svg"
            titleSize="h2"
          />
        </Box>
      ) : (
        <>
          {renderContent()}
          {historyEnabled && <EducationHistory history={history} />}
        </>
      )}
    </IntroWrapper>
  )
}

export default EducationOverview
