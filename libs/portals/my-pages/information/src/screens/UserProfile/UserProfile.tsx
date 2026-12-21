import { useLocale } from '@island.is/localization'
import {
  ISLANDIS_SLUG,
  IntroWrapper,
  m,
} from '@island.is/portals/my-pages/core'
import { useUserInfo } from '@island.is/react-spa/bff'
import { Features, useFeatureFlag } from '@island.is/react/feature-flags'
import { Markdown } from '@island.is/shared/components'
import ProfileForm from '../../components/PersonalInformation/Forms/ProfileForm/ProfileForm'
import { msg } from '../../lib/messages'

const UserProfile = () => {
  const { formatMessage } = useLocale()
  const { profile } = useUserInfo()
  const { value: isStraetoConsentEnabled } = useFeatureFlag(
    Features.isServicePortalTRStraetoConsentEnabled,
    false,
  )

  return (
    <IntroWrapper
      marginBottom={[4, 4, 6]}
      title={formatMessage(m.mySettingsPersonalInformation)}
      introComponent={
        <Markdown>{formatMessage(msg.userProfileIntro)}</Markdown>
      }
      serviceProvider={{
        slug: ISLANDIS_SLUG,
        tooltip: formatMessage(m.userProfileTooltip),
      }}
      desktopContentSpan="10/12"
    >
      <ProfileForm
        showIntroText={false}
        title={profile.name || ''}
        showRegisteredDevice
        showStraetoConsent={isStraetoConsentEnabled && !profile.actor}
      />
    </IntroWrapper>
  )
}

export default UserProfile
