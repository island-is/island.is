import {
  Box,
  Drawer,
  Icon,
  Pagination,
  Table as T,
  Tag,
  Text,
  toast,
  Tooltip,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import format from 'date-fns/format'
import { m } from '../../lib/messages'
import {
  getLogoFromContentfulSlug,
  getSlugFromType,
  statusMapper,
} from '../../shared/utils'
import { AdminApplication } from '../../types/adminApplication'
import { ApplicationDetails } from '../ApplicationDetails/ApplicationDetails'
import { Organization } from '@island.is/shared/types'
import copyToClipboard from 'copy-to-clipboard'
import * as styles from './ApplicationsTable.css'
import { MouseEvent } from 'react'
import { ApplicationTypes } from '@island.is/application/types'
import { isExpired } from '@island.is/application/core'
import {
  getApplicationsBaseUrl,
  getFormSystemApplicationBaseUrl,
} from '@island.is/portals/core'

interface Props {
  applications: AdminApplication[]
  page: number
  setPage: (n: number) => void
  pageSize: number
  organizations: Organization[]
  shouldShowCardButtons?: boolean
  numberOfItems?: number // Set this if using paginated data from api
  showAdminData?: boolean
  showInstitution?: boolean
  isSuperAdmin: boolean
  maxPage?: number
  hasActiveFilter?: boolean
}

export const ApplicationsTable = ({
  applications,
  page,
  setPage,
  pageSize,
  organizations,
  shouldShowCardButtons = true,
  numberOfItems,
  showAdminData,
  showInstitution,
  isSuperAdmin,
  maxPage,
  hasActiveFilter = true,
}: Props) => {
  const { formatMessage } = useLocale()

  const rawTotalPages = numberOfItems
    ? Math.ceil(numberOfItems / pageSize)
    : Math.ceil(applications.length / pageSize)

  const pagedDocuments = {
    from: numberOfItems ? 0 : (page - 1) * pageSize,
    to: numberOfItems ? numberOfItems : pageSize * page,
    totalPages: maxPage ? Math.min(rawTotalPages, maxPage) : rawTotalPages,
  }

  const copyApplicationLink = (application: AdminApplication) => {
    let copied: boolean | undefined
    if (application.isFormSystem) {
      const formSlug = application.formSlug
      const applicationId = application.id
      const baseUrl = getFormSystemApplicationBaseUrl()
      copied = copyToClipboard(`${baseUrl}/${formSlug}/${applicationId}`)
    } else {
      const typeId = application.typeId as unknown as ApplicationTypes
      const applicationId = application.id
      const baseUrl = getApplicationsBaseUrl()
      const slug = getSlugFromType(typeId)
      copied = copyToClipboard(`${baseUrl}/${slug}/${applicationId}`)
    }

    if (copied) {
      toast.success(formatMessage(m.copyLinkSuccessful))
    }
  }

  const handleCopyApplicationLink = (
    e: MouseEvent<HTMLButtonElement>,
    application: AdminApplication,
  ) => {
    // Stop propagation so that the copy button doesn't trigger the drawer opening
    e.stopPropagation()
    copyApplicationLink(application)
  }

  if (applications.length === 0) {
    const beyondCap = maxPage !== undefined && page > maxPage
    const emptyMessage =
      !hasActiveFilter || beyondCap ? m.pageBeyondLimit : m.notFound
    return (
      <>
        <Box
          display="flex"
          alignItems="center"
          columnGap={3}
          marginTop={[3, 3, 6]}
        >
          <Box
            flexGrow={1}
            borderBottomWidth="standard"
            borderColor="blue200"
          />
          <Text variant="medium" color="dark300" fontWeight="light">
            {formatMessage(emptyMessage)}
          </Text>
          <Box
            flexGrow={1}
            borderBottomWidth="standard"
            borderColor="blue200"
          />
        </Box>
        {hasActiveFilter && beyondCap && maxPage ? (
          <Box marginTop={[4, 4, 4, 6]}>
            <Pagination
              page={page}
              totalPages={maxPage}
              renderLink={(page, className, children) => (
                <button
                  className={className}
                  onClick={() => {
                    setPage(page)
                  }}
                >
                  {children}
                </button>
              )}
            />
          </Box>
        ) : null}
      </>
    )
  }

  return (
    <>
      <T.Table>
        <T.Head>
          <T.Row>
            <T.HeadData>
              <Box display="flex" alignItems="center">
                {formatMessage(m.dateModified)}
                <Icon icon="chevronDown" ariaHidden />
              </Box>
            </T.HeadData>
            {!showAdminData && (
              <T.HeadData>{formatMessage(m.application)}</T.HeadData>
            )}
            <T.HeadData>{formatMessage(m.applicant)}</T.HeadData>
            <T.HeadData>{formatMessage(m.applicantNationalId)}</T.HeadData>
            {showAdminData &&
              applications[0]?.adminData?.map((x) => (
                <T.HeadData key={x.key}>
                  {formatMessage(x.label) ?? ''}
                </T.HeadData>
              ))}
            <T.HeadData>{formatMessage(m.dateCreated)}</T.HeadData>
            {isSuperAdmin && showInstitution && (
              <T.HeadData>{formatMessage(m.institution)}</T.HeadData>
            )}
            <T.HeadData>{formatMessage(m.status)}</T.HeadData>
            <T.HeadData />
          </T.Row>
        </T.Head>
        <T.Body>
          {applications
            .slice(pagedDocuments.from, pagedDocuments.to)
            .map((application, index) => {
              const tag = statusMapper[application.status]
              const expired = isExpired(application)
              const logo = getLogoFromContentfulSlug(
                organizations,
                application.institutionContentfulSlug,
              )
              const cellText = application.pruned ? 'dark300' : 'currentColor'

              return (
                <Drawer
                  key={`${application.id}-${index}`}
                  ariaLabel={`application-drawer-${index}`}
                  baseId={`application-drawer-${index}`}
                  disclosure={
                    <tr
                      role="button"
                      aria-label={formatMessage(m.openApplication)}
                      className={
                        styles.focusableTableRow[
                          application.pruned ? 'pruned' : 'normal'
                        ]
                      }
                    >
                      <T.Data text={{ color: cellText }}>
                        {format(new Date(application.modified), 'dd.MM.yyyy')}
                      </T.Data>
                      {!showAdminData && (
                        <T.Data>
                          <Text
                            variant="eyebrow"
                            color={application.pruned ? 'dark300' : 'blue400'}
                          >
                            {application.name}
                          </Text>
                        </T.Data>
                      )}
                      <T.Data text={{ color: cellText }}>
                        {application.applicantName ?? ''}
                      </T.Data>
                      <T.Data text={{ color: cellText }}>
                        {application.applicant}
                      </T.Data>
                      {showAdminData &&
                        application.adminData?.map((x) => (
                          <T.Data key={x.key} text={{ color: cellText }}>
                            {x.values?.join(', ') ?? ''}
                          </T.Data>
                        ))}
                      <T.Data text={{ color: cellText }}>
                        {format(new Date(application.created), 'dd.MM.yyyy')}
                      </T.Data>
                      {isSuperAdmin && showInstitution && (
                        <T.Data>
                          <Box display="flex" alignItems="center">
                            <Tooltip text={application.institution ?? ''}>
                              <img src={logo} alt="" className={styles.logo} />
                            </Tooltip>
                          </Box>
                        </T.Data>
                      )}
                      <T.Data>
                        <Tag
                          disabled
                          variant={expired ? 'dark' : tag.variant}
                          truncate
                        >
                          {formatMessage(expired ? m.tagsExpired : tag.label)}
                        </Tag>
                      </T.Data>
                      <T.Data>
                        <Box
                          display="flex"
                          alignItems="center"
                          justifyContent="flexEnd"
                        >
                          <Tooltip
                            text={formatMessage(m.copyLinkToApplication)}
                          >
                            <button
                              aria-label={formatMessage(
                                m.copyLinkToApplication,
                              )}
                              onClick={(e) =>
                                handleCopyApplicationLink(e, application)
                              }
                            >
                              <Icon
                                type="outline"
                                color="blue400"
                                icon="copy"
                              />
                            </button>
                          </Tooltip>
                        </Box>
                      </T.Data>
                    </tr>
                  }
                >
                  <ApplicationDetails
                    application={application}
                    onCopyApplicationLink={copyApplicationLink}
                    shouldShowCardButtons={shouldShowCardButtons}
                  />
                </Drawer>
              )
            })}
        </T.Body>
      </T.Table>
      {numberOfItems || applications.length > pageSize ? (
        <Box marginTop={[4, 4, 4, 6]}>
          <Pagination
            page={page}
            totalPages={pagedDocuments.totalPages}
            renderLink={(page, className, children) => (
              <button
                className={className}
                onClick={() => {
                  setPage(page)
                }}
              >
                {children}
              </button>
            )}
          />
        </Box>
      ) : null}
    </>
  )
}
