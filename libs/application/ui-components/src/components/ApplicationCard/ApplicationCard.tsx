import * as React from 'react'
import { Box, Icon, Inline, Text } from '@island.is/island-ui/core'
import * as styles from './ApplicationCard.css'
import { ApplicationCardDelete } from './components/ApplicationCardDelete'
import { dateFormat } from '@island.is/shared/constants'
import format from 'date-fns/format'
import { ApplicationCardHistory } from './components/ApplicationCardHistory'
import { ApplicationCardProgress } from './components/ApplicationCardProgress'
import { ApplicationCardTag } from './components/ApplicationCardTag'
import { useLocale } from '@island.is/localization'
import { defaultCardDataByStatus } from './utils/defaultData'
import { ApplicationCardFields } from './types'
import { buildHistoryItems } from './utils/history'
import { ApplicationStatus } from '@island.is/application/types'
import { coreMessages, isExpired } from '@island.is/application/core'
import { useOpenApplication } from '../../hooks/useOpenApplication'

export type ApplicationCardProps = {
  /**
   * The application to display in the card.
   */
  application: ApplicationCardFields
  /**
   * The logo of the application.
   * TODO: This prop should not exist and rather the card component should render correct logo based on the application
   */
  logo?: string
  /**
   * Should the card be focused?
   */
  focused?: boolean
  /**
   * Method that is invoked when an application is deleted.
   * Used to refetch the data to keep the list up to date
   */
  onDelete?: () => void
  /**
   * Method that is invoked when application card button is clicked.
   * Defaults to opening the application in a new tab
   */
  onClick?: (id: string) => void
  /**
   * Should the card buttons be shown?
   */
  shouldShowCardButtons?: boolean
  /**
   * Application slug
   */
  slug?: string
  /**
   * The path to the application.
   */
  applicationPath?: string
}

export const ApplicationCard = ({
  application,
  onDelete,
  onClick,
  logo,
  focused = false,
  shouldShowCardButtons = true,
}: ApplicationCardProps) => {
  const { status, actionCard, modified, pruneAt } = application
  const { lang: locale, formatMessage } = useLocale()
  const { openApplication: defaultOpen, slug } = useOpenApplication(application)
  const dateOnlyFormat = locale === 'is' ? dateFormat.is : dateFormat.en
  const dateTimeFormat =
    locale === 'is'
      ? `${dateFormat.is} 'kl.' HH:mm`
      : `${dateFormat.en} 'at' hh:mm aaa`
  const defaultData = defaultCardDataByStatus[status]
  const heading = actionCard?.title ?? application.name
  const openApplication = onClick
    ? () => onClick(`${slug}/${application.id}`)
    : defaultOpen
  const expired = isExpired(application)
  const showCardButtons = shouldShowCardButtons && !application.pruned
  const historyItems = buildHistoryItems(
    application,
    formatMessage,
    { dateTimeFormat, dateOnlyFormat },
    showCardButtons ? openApplication : undefined,
  )

  const MS_PER_DAY = 1000 * 60 * 60 * 24
  const toUtcStartOfDay = (value: Date | string) => {
    const date = new Date(value)
    return Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
    )
  }
  const daysRemaining =
    pruneAt && actionCard?.displayPruneAt
      ? Math.ceil(
          (toUtcStartOfDay(pruneAt) - toUtcStartOfDay(new Date())) / MS_PER_DAY,
        )
      : undefined

  const shouldRenderProgress = status === 'draft'
  const showHistory =
    application.status !== ApplicationStatus.DRAFT &&
    historyItems &&
    historyItems.length > 0

  return (
    <Box
      display="flex"
      flexDirection="column"
      borderColor={focused ? 'mint400' : 'blue200'}
      borderRadius="large"
      borderWidth="standard"
      paddingX={[3, 3, 4]}
      paddingY={3}
      dataTestId={`application-card`}
      background="white"
    >
      <Box
        alignItems={['flexStart', 'center']}
        display="flex"
        flexDirection="row"
        justifyContent="spaceBetween"
        marginBottom={2}
      >
        <Box display="flex" alignItems="center" justifyContent="center">
          <Box display="flex" marginRight={1} justifyContent="center">
            <Icon icon="time" size="medium" type="outline" color="blue400" />
          </Box>
          <Box display="flex" justifyContent="center">
            <Text variant="small">
              {format(new Date(modified), dateTimeFormat)}
              {daysRemaining !== undefined && daysRemaining > 0 && (
                <>
                  {' · '}
                  <Text
                    as="span"
                    variant="small"
                    color={daysRemaining < 7 ? 'red400' : 'dark300'}
                  >
                    {daysRemaining === 1
                      ? formatMessage(coreMessages.oneDayRemaining)
                      : formatMessage(coreMessages.daysRemaining, {
                          count: daysRemaining,
                        })}
                  </Text>
                </>
              )}
            </Text>
          </Box>
        </Box>
        <Inline alignY="center" justifyContent="flexEnd" space={1}>
          <ApplicationCardTag
            actionCard={actionCard}
            defaultData={defaultData}
            expired={expired}
          />
          {actionCard && actionCard.deleteButton && (
            <ApplicationCardDelete
              application={application}
              onDelete={onDelete}
            />
          )}
        </Inline>
      </Box>

      <Box flexDirection="row" width="full">
        {heading && (
          <Box
            display="flex"
            flexDirection="row"
            justifyContent="spaceBetween"
            alignItems={['flexStart', 'flexStart', 'flexEnd']}
          >
            <Box display="flex" flexDirection="row" alignItems="center">
              {logo && (
                <Box
                  padding={2}
                  marginRight={2}
                  className={styles.logo}
                  style={{ backgroundImage: `url(${logo})` }}
                ></Box>
              )}
              <Text variant="h3" color="currentColor">
                {heading}
              </Text>
            </Box>
          </Box>
        )}

        {actionCard?.description && (
          <Text paddingTop={heading ? 1 : 0}>{actionCard.description}</Text>
        )}
      </Box>

      {shouldRenderProgress ? (
        <ApplicationCardProgress
          application={application}
          defaultData={defaultData}
          shouldShowCardButtons={showCardButtons}
          onOpenApplication={openApplication}
        />
      ) : showHistory ? (
        <ApplicationCardHistory items={historyItems} />
      ) : (
        <ApplicationCardProgress
          application={application}
          defaultData={defaultData}
          shouldShowCardButtons={showCardButtons}
          onOpenApplication={openApplication}
          forceDefault
        />
      )}
    </Box>
  )
}
