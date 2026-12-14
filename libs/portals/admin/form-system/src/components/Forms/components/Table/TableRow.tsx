import { useLazyQuery, useMutation } from '@apollo/client'
import { FormStatus } from '@island.is/form-system/enums'
import {
  COPY_FORM,
  EXPORT_FORM,
  FormListItem,
  GET_APPLICATION_JSON_SAMPLE,
  GET_FORM,
  GET_FORMS,
  UPDATE_FORM_STATUS,
} from '@island.is/form-system/graphql'
import { m } from '@island.is/form-system/ui'
import {
  Box,
  Button,
  GridColumn as Column,
  DialogPrompt,
  Divider,
  DropdownMenu,
  Icon,
  Inline,
  ModalBase,
  GridRow as Row,
  Select,
  Stack,
  Text,
  toast,
} from '@island.is/island-ui/core'
import { getStaticEnv } from '@island.is/shared/utils'
import {
  Dispatch,
  SetStateAction,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'
import AnimateHeight from 'react-animate-height'
import { useIntl } from 'react-intl'
import { useLocation, useNavigate } from 'react-router-dom'
import { FormSystemPaths } from '../../../../lib/paths'
import { hasEnglishForAllNameFields } from '../../../../lib/utils/validateNameTranslations'
import { hasZendeskSettingsForPublish } from '../../../../lib/utils/validateZendeskBrand'
import { StatusTag } from '../../../StatusTag/StatusTag'
import * as styles from './TableRow.css'
import { FormsContext } from '../../../../context/FormsContext'

interface Props {
  id?: string | null
  name?: string
  created?: Date
  lastModified?: Date
  options?: string
  isHeader: boolean
  slug?: string
  setFormsState: Dispatch<SetStateAction<FormListItem[]>>
  status?: string
  url?: string
  lastModifiedBy?: string
  isInaccessible?: boolean
}

const PATH = getStaticEnv('SI_PUBLIC_FORM_SYSTEM_URL')

interface ColumnTextProps {
  text: string | number
  isOpen: boolean
  isInaccessible: boolean
}

const ColumnText = ({ text, isOpen, isInaccessible }: ColumnTextProps) => (
  <Box width="full" textAlign="left" paddingLeft={1}>
    <Inline space={1} alignY="center">
      <Text variant="medium" fontWeight={isOpen ? 'semiBold' : 'regular'}>
        {text}
      </Text>
      {isInaccessible && <Icon icon="lockClosed" size="small" ariaHidden />}
    </Inline>
  </Box>
)

export const TableRow = ({
  id,
  name,
  lastModified,
  lastModifiedBy,
  setFormsState,
  slug,
  status,
  url,
  isInaccessible = false,
}: Props) => {
  const {
    forms,
    isAdmin,
    organizations,
    organizationNationalId,
    getOrganizationGeneration,
    refreshForms,
  } = useContext(FormsContext)
  const [isOpen, setIsOpen] = useState(false)
  const [
    selectedCopyOrganizationNationalId,
    setSelectedCopyOrganizationNationalId,
  ] = useState('')
  const navigate = useNavigate()
  const { formatMessage, formatDate } = useIntl()
  const [updateFormStatus] = useMutation(UPDATE_FORM_STATUS)
  const [copyForm] = useMutation(COPY_FORM)
  const [getForm] = useLazyQuery(GET_FORM, { fetchPolicy: 'no-cache' })
  const [getForms] = useLazyQuery(GET_FORMS, { fetchPolicy: 'no-cache' })
  const [exportForm] = useLazyQuery(EXPORT_FORM, { fetchPolicy: 'no-cache' })
  const [getJsonSample] = useLazyQuery(GET_APPLICATION_JSON_SAMPLE, {
    fetchPolicy: 'no-cache',
  })
  const location = useLocation()
  const handleToggle = () => setIsOpen((prev) => !prev)

  const sortedOrganizations = useMemo(
    () =>
      [...organizations].sort((a, b) =>
        (a.label ?? '').localeCompare(b.label ?? '', 'is', {
          sensitivity: 'base',
        }),
      ),
    [organizations],
  )

  const selectedCopyOrganization = sortedOrganizations.find(
    (org) => org.value === selectedCopyOrganizationNationalId,
  )

  const copyFormToOrganization = useCallback(
    async (
      copyOrganizationNationalId?: string,
      addCopiedFormToState = true,
    ) => {
      if (!id || !copyOrganizationNationalId) return false

      try {
        const { data } = await copyForm({
          variables: {
            input: {
              id,
              organizationNationalId: copyOrganizationNationalId,
            },
          },
        })
        if (!addCopiedFormToState) return true

        const returnedForm = data?.copyFormSystemForm?.form

        if (!returnedForm) return false

        setFormsState((prevForms) => {
          return [returnedForm, ...prevForms]
        })

        return true
      } catch (error) {
        toast.error(
          formatMessage({
            id: 'copyFormError',
            defaultMessage: 'Ekki tókst að afrita eyðublað.',
          }),
        )
        return false
      }
    },
    [copyForm, formatMessage, id, setFormsState],
  )

  const dropdownItems = useMemo(() => {
    const exportDefinition = {
      title: formatMessage(m.exportForm),
      icon: 'download' as const,
      iconType: 'outline' as const,
      onClick: async () => {
        if (!id) return
        try {
          const { data } = await exportForm({ variables: { input: { id } } })
          if (!data?.exportFormSystemForm)
            throw new Error('Missing form export')
          const blob = new Blob([data.exportFormSystemForm], {
            type: 'application/json;charset=utf-8',
          })
          const blobUrl = URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.href = blobUrl
          link.download = `${(slug?.trim() || 'form').replace(
            /[\\/:*?"<>|]/g,
            '-',
          )}-form.json`
          document.body.appendChild(link)
          link.click()
          link.remove()
          setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000)
        } catch {
          toast.error(formatMessage(m.exportFormError))
        }
      },
    }

    const copy = {
      title: formatMessage(m.copy),
      icon: 'copy' as const,
      iconType: 'outline' as const,
      onClick: async () => copyFormToOrganization(organizationNationalId),
    }

    const copyToDifferentOrganization = {
      title: formatMessage(m.copyToDifferentOrganization),
      icon: 'copy' as const,
      iconType: 'outline' as const,
      render: () => (
        <ModalBase
          baseId={`copy-form-to-organization-${id}`}
          modalLabel={formatMessage(m.copyToDifferentOrganization)}
          className={styles.modal}
          onVisibilityChange={(isVisible) => {
            if (!isVisible) {
              setSelectedCopyOrganizationNationalId('')
            }
          }}
          disclosure={
            <Box
              display="flex"
              alignItems="center"
              width="full"
              marginRight={2}
              paddingY={2}
              paddingLeft={1}
              cursor="pointer"
            >
              <Box
                marginX={2}
                display="flex"
                alignItems="center"
                justifyContent="center"
              >
                <Icon icon="copy" size="small" color="blue400" type="outline" />
              </Box>

              <Text variant="eyebrow">
                {formatMessage(m.copyToDifferentOrganization)}
              </Text>
            </Box>
          }
        >
          {({ closeModal }: { closeModal: () => void }) => (
            <Box
              background="white"
              paddingY={[3, 6, 12]}
              paddingX={[3, 6, 12, 15]}
            >
              <Box className={styles.closeButton}>
                <Button
                  circle
                  colorScheme="negative"
                  icon="close"
                  aria-label={formatMessage(m.cancel)}
                  onClick={closeModal}
                  size="large"
                />
              </Box>

              <Text variant="h2" as="h2" marginBottom={3}>
                {formatMessage(m.copyToDifferentOrganization)}
              </Text>

              <Select
                name={`copy-organization-${id}`}
                label={formatMessage(m.organization)}
                options={sortedOrganizations}
                size="sm"
                value={selectedCopyOrganization}
                onChange={(selected) => {
                  setSelectedCopyOrganizationNationalId(selected?.value ?? '')
                }}
              />

              <Box
                marginTop={4}
                display="flex"
                flexDirection="row"
                justifyContent="spaceBetween"
              >
                <Box paddingRight={2}>
                  <Button variant="ghost" size="small" onClick={closeModal}>
                    {formatMessage(m.cancel)}
                  </Button>
                </Box>
                <Box>
                  <Button
                    variant="ghost"
                    size="small"
                    disabled={!selectedCopyOrganizationNationalId}
                    onClick={async () => {
                      const copySuccessful = await copyFormToOrganization(
                        selectedCopyOrganizationNationalId,
                        false,
                      )
                      if (copySuccessful && selectedCopyOrganization) {
                        toast.success(
                          formatMessage(m.copyToDifferentOrganizationSuccess, {
                            organization: selectedCopyOrganization.label,
                          }),
                        )
                      }
                      closeModal()
                    }}
                  >
                    {formatMessage(m.copy)}
                  </Button>
                </Box>
              </Box>
            </Box>
          )}
        </ModalBase>
      ),
    }

    const changePublishedForm = {
      title: formatMessage(m.edit),
      icon: 'pencil' as const,
      iconType: 'outline' as const,
      onClick: async () => {
        try {
          const { data: formsData } = await getForms({
            variables: { input: { nationalId: organizationNationalId } },
          })
          const refreshedForms = formsData?.formSystemForms?.forms?.filter(
            (form): form is FormListItem => form !== null,
          )
          if (!refreshedForms) throw new Error('Missing forms list')
          setFormsState(refreshedForms)

          if (
            slug &&
            refreshedForms.some(
              (form) =>
                form.slug === `${slug}-i-breytingu` &&
                form.status === FormStatus.PUBLISHED_BEING_CHANGED,
            )
          ) {
            toast.warning(
              formatMessage({
                id: 'publishedFormAlreadyBeingChanged',
                defaultMessage:
                  'Það er þegar til eyðublað af þessari gerð með stöðuna Útgefið í breytingu.',
              }),
            )
            return
          }
          const { data } = await updateFormStatus({
            variables: {
              input: {
                id,
                updateFormStatusDto: {
                  newStatus: FormStatus.PUBLISHED_BEING_CHANGED,
                },
              },
            },
          })
          const returnedForm = data?.updateFormSystemFormStatus?.form
          if (!returnedForm?.id)
            throw new Error('Missing created form revision')
          setFormsState((prevForms) => [returnedForm, ...prevForms])
          toast.warning(formatMessage(m.publishedFormRevisionCreatedWarning))
        } catch (error) {
          toast.error(
            formatMessage({
              id: 'changePublishedFormError',
              defaultMessage: 'Ekki tókst að breyta útgefnu eyðublaði.',
            }),
          )
          console.error('Error publishing form:', error)
        }
      },
    }

    const showUnknownOutcome = () =>
      toast.warning(
        formatMessage({
          id: 'publishChangedFormOutcomeUnknown',
          defaultMessage:
            'Ekki tókst að staðfesta hvort eyðublaðið var gefið út. Endurhladdu síðuna áður en þú reynir aftur.',
        }),
      )

    const publish = {
      title: formatMessage(m.publish),
      icon: 'star' as const,
      iconType: 'outline' as const,
      onClick: async () => {
        const organizationGeneration = getOrganizationGeneration()
        const { data: formData } = await getForm({
          variables: { input: { id } },
        })
        const form = formData?.formSystemForm?.form
        if (!form || !hasEnglishForAllNameFields(form)) {
          toast.warning(formatMessage(m.translationNeededError))
          return
        }
        if (!hasZendeskSettingsForPublish(form)) {
          toast.warning(formatMessage(m.zendeskSettingsNeededError))
          return
        }
        try {
          await updateFormStatus({
            variables: {
              input: {
                id,
                updateFormStatusDto: { newStatus: FormStatus.PUBLISHED },
              },
            },
          })
          setFormsState((prevForms) =>
            prevForms.map((form) =>
              form.id === id
                ? {
                    ...form,
                    status: FormStatus.PUBLISHED,
                    isInaccessible: false,
                  }
                : form,
            ),
          )
        } catch (error) {
          console.error('Error publishing form:', error)
          if (organizationGeneration !== getOrganizationGeneration()) return
          try {
            await refreshForms(organizationGeneration)
          } catch (refreshError) {
            if (organizationGeneration !== getOrganizationGeneration()) return
            console.error(
              'Error refreshing forms after publishing:',
              refreshError,
            )
            showUnknownOutcome()
          }
        }
      },
    }

    const publishChanged = {
      title: formatMessage(m.publish),
      icon: 'star' as const,
      iconType: 'outline' as const,
      onClick: async () => {
        const organizationGeneration = getOrganizationGeneration()
        let publishAttempted = false
        try {
          const { data: formData, error: loadError } = await getForm({
            variables: { input: { id } },
          })
          if (loadError) throw loadError
          const form = formData?.formSystemForm?.form
          if (!form) throw new Error('Missing form')
          if (!hasEnglishForAllNameFields(form)) {
            toast.warning(formatMessage(m.translationNeededError))
            return
          }
          if (!hasZendeskSettingsForPublish(form)) {
            toast.warning(formatMessage(m.zendeskSettingsNeededError))
            return
          }
          publishAttempted = true
          const { data } = await updateFormStatus({
            variables: {
              input: {
                id,
                updateFormStatusDto: { newStatus: FormStatus.PUBLISHED },
              },
            },
          })
          setFormsState((prevForms) => {
            const returnedForm = data.updateFormSystemFormStatus.form
            const publishedSlug = returnedForm?.slug?.replace(
              /-archived-\d+$/,
              '',
            )

            return prevForms
              .map((form) =>
                form.id === id
                  ? {
                      ...form,
                      status: FormStatus.PUBLISHED,
                      isInaccessible: false,
                      slug:
                        slug === publishedSlug + '-i-breytingu'
                          ? publishedSlug
                          : slug,
                    }
                  : form,
              )
              .filter((form) => form.id !== returnedForm.id)
          })
        } catch (error) {
          console.error('Error publishing form:', error)
          if (organizationGeneration !== getOrganizationGeneration()) return
          if (!publishAttempted) {
            toast.error(
              formatMessage({
                id: 'publishChangedFormLoadFailed',
                defaultMessage:
                  'Ekki tókst að sækja eyðublaðið. Vinsamlegast reyndu aftur.',
              }),
            )
            return
          }
          if (publishAttempted) {
            try {
              const refreshedForms = await refreshForms(organizationGeneration)
              if (!refreshedForms) return

              const refreshedForm = refreshedForms.find(
                (form) => form.id === id,
              )
              if (refreshedForm?.status === FormStatus.PUBLISHED) {
                return
              }
              if (
                refreshedForm?.status === FormStatus.PUBLISHED_BEING_CHANGED
              ) {
                showUnknownOutcome()
                return
              }
            } catch (refreshError) {
              if (organizationGeneration !== getOrganizationGeneration()) return
              console.error(
                'Error refreshing forms after publishing:',
                refreshError,
              )
              showUnknownOutcome()
              return
            }
          }
          toast.error(
            formatMessage({
              id: 'publishChangedFormFailed',
              defaultMessage:
                'Ekki er hægt að gefa út breytt eyðublað ef upphaflega útgefna formið hefur verið tekið úr útgáfu. Ef þetta á ekki við, vinsamlegast reyndu aftur.',
            }),
          )
        }
      },
    }

    const test = {
      title: formatMessage(m.tryOut),
      icon: 'open' as const,
      iconType: 'outline' as const,
      onClick: () => {
        if (slug) {
          window.open(`${PATH}/${slug}`, '_blank', 'noopener,noreferrer')
        } else {
          toast.error(
            formatMessage({
              id: 'slugMissing',
              defaultMessage: 'Það vantar slug',
            }),
          )
        }
      },
    }

    const getJson = {
      title: formatMessage(m.getJson),
      icon: 'download' as const,
      iconType: 'outline' as const,
      onClick: async (_event: any, menu: any) => {
        if (!id) return

        try {
          const { data } = await getJsonSample({
            variables: { input: { id } },
          })

          const jsonSample = data?.formSystemApplicationJsonSample?.jsonSample
          if (!jsonSample) return

          // const trimmedJson = removeTypename(jsonSample)

          const blob = new Blob(
            [
              JSON.stringify(
                jsonSample,
                (key, value) =>
                  key === '__typename' || value === null ? undefined : value,
                2,
              ),
            ],
            {
              type: 'application/json;charset=utf-8',
            },
          )
          const blobUrl = URL.createObjectURL(blob)

          const safeSlug = (slug?.trim() || 'form').replace(
            /[\\/:*?"<>|]/g,
            '-',
          )
          const fileName = `${safeSlug}.json`

          const a = document.createElement('a')
          a.href = blobUrl
          a.download = fileName
          a.rel = 'noopener'
          document.body.appendChild(a)
          a.click()
          a.remove()

          menu?.hide?.()

          setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000)
        } catch (e) {
          // optionally toast / console.error here
          console.error(e)
        }
      },
    }

    const getDelIcon = () => {
      if (status === FormStatus.PUBLISHED) return 'archive' as const
      if (status === FormStatus.PUBLISHED_BEING_CHANGED) return 'trash' as const
      return 'trash' as const
    }

    const del = {
      title: formatMessage(m.delete),
      icon: getDelIcon(),
      iconType: 'outline' as const,
      render: () => (
        <DialogPrompt
          title={
            status === FormStatus.PUBLISHED
              ? formatMessage(m.unpublish)
              : formatMessage(m.delete)
          }
          baseId={`delete-form-${id}`}
          ariaLabel={`delete-form-${id}`}
          description={
            status === FormStatus.PUBLISHED
              ? formatMessage(m.unpublishFormWithRevisionWarning, {
                  formName: name,
                })
              : formatMessage(m.deleteFormWarning, { formName: name })
          }
          disclosureElement={
            <Box
              display="flex"
              alignItems="center"
              width="full"
              marginRight={2}
              paddingY={2}
              paddingLeft={1}
              cursor="pointer"
            >
              <Box
                marginX={2}
                display="flex"
                alignItems="center"
                justifyContent="center"
              >
                <Icon
                  icon={getDelIcon()}
                  size="small"
                  color="red600"
                  type="outline"
                />
              </Box>

              <Text variant="eyebrow" color="red600">
                {status === FormStatus.PUBLISHED
                  ? formatMessage(m.unpublish)
                  : formatMessage(m.delete)}
              </Text>
            </Box>
          }
          buttonTextCancel={formatMessage(m.cancel)}
          buttonTextConfirm={
            status === FormStatus.PUBLISHED
              ? formatMessage(m.unpublish)
              : formatMessage(m.delete)
          }
          onConfirm={async () => {
            try {
              const { data } = await updateFormStatus({
                variables: {
                  input: {
                    id,
                    updateFormStatusDto: { newStatus: FormStatus.ARCHIVED },
                  },
                },
              })
              setFormsState((prevForms) => {
                const filtered = prevForms.filter(
                  (form) =>
                    form.id !== id &&
                    !(
                      status === FormStatus.PUBLISHED &&
                      form.derivedFrom === id &&
                      form.status === FormStatus.PUBLISHED_BEING_CHANGED
                    ),
                )
                const returnedForm = data.updateFormSystemFormStatus.form
                return returnedForm ? [returnedForm, ...filtered] : filtered
              })
            } catch (error) {
              console.error('Error deleting form:', error)
            }
          }}
        />
      ),
    }

    if (status === FormStatus.PUBLISHED) {
      return [
        exportDefinition,
        getJson,
        copy,
        ...(isAdmin ? [copyToDifferentOrganization] : []),
        changePublishedForm,
        del,
      ]
    } else if (status === FormStatus.PUBLISHED_BEING_CHANGED) {
      return [test, exportDefinition, getJson, publishChanged, del]
    }

    return [
      test,
      exportDefinition,
      getJson,
      copy,
      ...(isAdmin ? [copyToDifferentOrganization] : []),
      publish,
      del,
    ]
  }, [
    forms,
    id,
    slug,
    status,
    isAdmin,
    formatMessage,
    exportForm,
    getForms,
    getOrganizationGeneration,
    refreshForms,
    updateFormStatus,
    copyFormToOrganization,
    organizationNationalId,
    selectedCopyOrganization,
    selectedCopyOrganizationNationalId,
    sortedOrganizations,
    setFormsState,
    name,
  ])

  const updateForm = async (currentStatus: string) => {
    try {
      await updateFormStatus({
        variables: {
          input: {
            id,
            updateFormStatusDto: {
              newStatus: currentStatus,
            },
          },
        },
      })
    } catch (error) {
      console.error('Error updating form:', error)
      toast.error(
        formatMessage({
          id: 'openFormForEditingError',
          defaultMessage: 'Ekki tókst að opna eyðublaðið til breytinga.',
        }),
      )
      return
    }

    navigate(
      `${FormSystemPaths.Form.replace(':formId', String(id))}${
        location.search
      }`,
      {
        state: {
          id,
        },
      },
    )
  }

  const view = async () => {
    navigate(
      `${FormSystemPaths.Form.replace(':formId', String(id))}${
        location.search
      }`,
      {
        state: {
          id,
          readOnly: true,
        },
      },
    )
  }

  return (
    <Box paddingTop={2} role="button" aria-expanded={isOpen} tabIndex={0}>
      <Box onClick={handleToggle} className={styles.clickable}>
        <Row key={id}>
          <Column span={['6/12', '7/12', '6/12', '7/12']}>
            <Inline space={2}>
              <Icon
                icon={isOpen ? 'remove' : 'add'}
                size="small"
                color="blue600"
              />
              <ColumnText
                text={name ? name : ''}
                isOpen={isOpen}
                isInaccessible={isInaccessible}
              />
            </Inline>
          </Column>
          <Column span="2/12" hiddenBelow="md">
            <Box display="flex" justifyContent="flexStart">
              <Text variant="medium">
                {formatDate(lastModified ? lastModified : new Date(), {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                })}
              </Text>
            </Box>
          </Column>

          <Column span={['2/12', '2/12', '2/12', '1/12']}>
            <Box display="flex" justifyContent="flexStart">
              <StatusTag status={status ?? ''} />
            </Box>
          </Column>

          <Column span={['4/12', '3/12', '2/12', '2/12']}>
            <Box display="flex" justifyContent="flexEnd" alignItems="center">
              {(status === FormStatus.IN_DEVELOPMENT ||
                status === FormStatus.PUBLISHED_BEING_CHANGED) && (
                <Box
                  onClick={(e) => {
                    e.stopPropagation()
                  }}
                >
                  <Button
                    icon="pencil"
                    circle
                    colorScheme="negative"
                    inline
                    onClick={() => updateForm(status)}
                    title="Breyta"
                  />
                </Box>
              )}
              <Box
                onClick={(e) => {
                  e.stopPropagation()
                }}
              >
                <Button
                  icon="eye"
                  circle
                  colorScheme="negative"
                  inline
                  onClick={() => view()}
                  title="Skoða"
                />
              </Box>

              <Box
                className={styles.actionsMenu}
                marginRight={2}
                onClick={(e) => e.stopPropagation()}
              >
                <DropdownMenu
                  menuLabel={`${formatMessage(m.actions)} ${name}`}
                  disclosure={
                    <Button
                      icon="ellipsisVertical"
                      circle
                      colorScheme="negative"
                      title={formatMessage(m.actions)}
                      inline
                      aria-label={`Aðgerðir`}
                    />
                  }
                  items={dropdownItems}
                />
              </Box>
            </Box>
          </Column>
        </Row>
      </Box>
      <AnimateHeight
        height={isOpen ? 'auto' : 0}
        duration={220}
        easing="cubic-bezier(0.4, 0, 0.2, 1)"
        animateOpacity
      >
        <Box paddingTop={1} paddingBottom={2} paddingLeft={1}>
          <Column span="12/12">
            <Stack space={1}>
              {isInaccessible && (
                <Row>
                  <Text variant="medium">
                    {formatMessage({
                      id: 'formInaccessible',
                      defaultMessage: 'Eyðublaðið er ekki aðgengilegt.',
                    })}
                  </Text>
                </Row>
              )}
              <Row>
                <Inline space={2}>
                  <Text variant="medium">
                    <strong>Slóð:</strong>{' '}
                    {slug ? (
                      <span
                        role="link"
                        onClick={() =>
                          window.open(
                            `${PATH}/${slug}`,
                            '_blank',
                            'noopener,noreferrer',
                          )
                        }
                        className={styles.linkStyle}
                      >
                        {`${PATH}/${slug}`}
                      </span>
                    ) : (
                      '—'
                    )}
                  </Text>
                  <Box
                    className={styles.clickable}
                    onClick={() => {
                      navigator.clipboard.writeText(`${PATH}/${slug}`)
                    }}
                    title="Afrita slóð"
                  >
                    <Icon
                      icon="copy"
                      size="medium"
                      color="blue400"
                      type="outline"
                    />
                  </Box>
                </Inline>
              </Row>
              <Row>
                <Text variant="medium" className={styles.capitalizeText}>
                  <strong>Móttökukerfi:</strong> {url || '—'}
                </Text>
              </Row>
              <Row>
                <Text variant="medium">
                  <strong>Síðast breytt af:</strong> {lastModifiedBy ?? '—'}
                </Text>
              </Row>
            </Stack>
          </Column>
        </Box>
      </AnimateHeight>

      <Divider />
    </Box>
  )
}
