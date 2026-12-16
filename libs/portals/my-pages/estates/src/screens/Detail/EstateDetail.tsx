import { ReactNode, useState } from 'react'
import { useParams } from 'react-router-dom'

import { LocaleEnum } from '@island.is/api/schema'
import {
  AccordionItem,
  AlertMessage,
  Box,
  FormStepperThemes,
  GridColumn,
  GridRow,
  HistorySection,
  HistoryStepper,
  Stack,
  Table as T,
  Tag,
  Text,
  VisuallyHidden,
} from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  CardLoader,
  formatDateOnly,
  IntroWrapper,
  LinkButton,
  m,
  PdfModal,
  SYSLUMENN_SLUG,
} from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'

import { EstateDocumentCard } from '../../components/EstateDocumentCard/EstateDocumentCard'
import { estatesMessages as em } from '../../lib/messages'
import { EstatesPaths } from '../../lib/paths'
import { useEstateDetailQuery } from './EstateDetail.generated'
import * as styles from './EstateDetail.css'

const DetailField = ({
  label,
  children,
}: {
  label?: string | null
  children: ReactNode
}) => (
  <Box>
    <Box component="dt">
      <Text as="span" variant="medium">
        {label}
      </Text>
    </Box>
    <Box component="dd" marginTop={1}>
      {children}
    </Box>
  </Box>
)

export const EstateDetail = () => {
  useNamespaces('sp.estates')
  const { formatMessage, lang } = useLocale()
  const { id } = useParams<{ id: string }>()
  const [activePdf, setActivePdf] = useState<{
    url: string
    title?: string
  } | null>(null)

  const { data, loading, error } = useEstateDetailQuery({
    variables: {
      input: {
        caseId: id ?? '',
        locale: lang === 'en' ? LocaleEnum.En : LocaleEnum.Is,
      },
    },
    skip: !id,
  })

  const estate = data?.estate
  const isFinished = estate?.status?.isOpen === false

  const formatDate = (date?: string | null) =>
    date ? formatDateOnly(date) : undefined

  const agentName = estate?.estateManager?.name ?? estate?.representative?.name
  const agentLabel = estate?.estateManager?.name
    ? formatMessage(em.estateManager)
    : estate?.representative?.text

  const latestDocuments = (estate?.documents ?? []).slice(0, 3)

  return (
    <IntroWrapper
      title={estate?.deceased?.name?.value ?? formatMessage(m.estatesDetail)}
      intro={em.intro}
      marginBottom={6}
      serviceProvider={{
        slug: SYSLUMENN_SLUG,
        tooltip: formatMessage(m.estatesTooltip),
      }}
      buttonGroup={{
        actions: [
          <LinkButton
            key="submit"
            to={formatMessage(em.filesButtonUrl)}
            text={formatMessage(em.submitDocuments)}
            icon="open"
            variant="utility"
          />,
          // TODO: add the "Veita umboð" (em.grantAuthorization) button once its URL is available
        ],
      }}
    >
      {loading && <CardLoader />}
      {error && <Problem error={error} noBorder={false} />}
      {!loading && !error && !estate && (
        <Problem type="no_data" noBorder={false} />
      )}

      {estate && (
        <>
          <Text as="h2" variant="eyebrow" color="purple400" marginBottom={2}>
            {formatMessage(em.basicInfoTitle)}
          </Text>
          <Box
            background="white"
            border="standard"
            borderRadius="large"
            padding={3}
            marginBottom={4}
          >
            <Box display="flex" flexDirection={['column', 'row']}>
              <Box
                component="dl"
                flexGrow={1}
                className={[styles.fieldList, styles.fieldWithDivider]}
              >
                <DetailField label={estate.deceased?.name?.label}>
                  <Text variant="h5">{estate.deceased?.name?.value}</Text>
                </DetailField>
                <DetailField label={estate.deceased?.nationalId?.label}>
                  <Text variant="h5">{estate.deceased?.nationalId?.value}</Text>
                </DetailField>
                {agentName && (
                  <DetailField label={agentLabel}>
                    <Text variant="h5">{agentName}</Text>
                  </DetailField>
                )}
              </Box>

              <Box
                component="dl"
                flexGrow={1}
                paddingLeft={[0, 3]}
                paddingTop={[3, 0]}
                className={styles.fieldList}
              >
                <DetailField label={estate.caseId?.label}>
                  <Text variant="h5">{estate.caseId?.value}</Text>
                </DetailField>
                {estate.deceased?.dateOfDeath && (
                  <DetailField label={estate.deceased.dateOfDeath.label}>
                    <Text variant="h5">
                      {formatDate(estate.deceased.dateOfDeath.value)}
                    </Text>
                  </DetailField>
                )}
                <DetailField label={formatMessage(m.status)}>
                  <Tag variant={isFinished ? 'mint' : 'blue'} outlined disabled>
                    {formatMessage(
                      isFinished ? em.statusFinished : em.statusInProgress,
                    )}
                  </Tag>
                </DetailField>
              </Box>

              <Box
                display={['none', 'flex']}
                alignItems="flexStart"
                justifyContent="flexEnd"
                paddingLeft={3}
                className={styles.illustrationWrapper}
              >
                <img
                  src="./assets/images/grieving.svg"
                  alt=""
                  className={styles.illustrationImg}
                />
              </Box>
            </Box>
          </Box>

          {(!!estate.nextSteps?.length || !!estate.deadline) && (
            <Box marginBottom={4}>
              <GridRow>
                {estate.nextSteps?.[0] && (
                  <GridColumn span={['12/12', '6/12']}>
                    <Text
                      as="h2"
                      variant="eyebrow"
                      color="purple400"
                      marginBottom={1}
                    >
                      {formatMessage(em.nextSteps)}
                    </Text>
                    <Box border="standard" borderRadius="large" padding={3}>
                      {estate.nextSteps[0].description && (
                        <Text as="h3" variant="h4" marginBottom={2}>
                          {estate.nextSteps[0].description}
                        </Text>
                      )}
                      {estate.nextSteps[0].detailedDescription && (
                        <Text variant="medium" marginBottom={3}>
                          {estate.nextSteps[0].detailedDescription}
                        </Text>
                      )}
                      <Box
                        display="flex"
                        justifyContent="spaceBetween"
                        alignItems="center"
                      >
                        {estate.nextSteps[0].stepStatus?.text && (
                          // TODO: map stepStatus.code to tag variant once the codes are known (e.g. red for "Umsókn ekki send inn")
                          <Tag variant="blue" outlined disabled>
                            {estate.nextSteps[0].stepStatus.text}
                          </Tag>
                        )}
                        {estate.nextSteps[0].action?.url &&
                          estate.nextSteps[0].action.label && (
                            <LinkButton
                              to={estate.nextSteps[0].action.url}
                              text={estate.nextSteps[0].action.label}
                              icon="arrowForward"
                              variant="text"
                            />
                          )}
                      </Box>
                    </Box>
                  </GridColumn>
                )}
                {estate.deadline && (
                  <GridColumn
                    span={['12/12', '6/12']}
                    paddingTop={[estate.nextSteps?.[0] ? 2 : 0, 0]}
                  >
                    <Text
                      as="h2"
                      variant="eyebrow"
                      color="purple400"
                      marginBottom={1}
                    >
                      {formatMessage(em.deadline)}
                    </Text>
                    <Box border="standard" borderRadius="large" padding={3}>
                      {estate.deadline.description && (
                        <Text as="h3" variant="h4" marginBottom={2}>
                          {estate.deadline.description}
                        </Text>
                      )}
                      {estate.deadline.detailedDescription && (
                        <Text variant="medium" marginBottom={3}>
                          {estate.deadline.detailedDescription}
                        </Text>
                      )}
                      {estate.deadline.daysRemaining != null && (
                        <Tag variant="purple" outlined disabled>
                          {formatMessage(em.daysLeft, {
                            count: estate.deadline.daysRemaining,
                          })}
                        </Tag>
                      )}
                    </Box>
                  </GridColumn>
                )}
              </GridRow>
            </Box>
          )}

          {!!estate.progress?.steps?.length && (
            <>
              {estate.progress.title && (
                <Text
                  as="h2"
                  variant="eyebrow"
                  color="purple400"
                  marginBottom={2}
                >
                  {estate.progress.title}
                </Text>
              )}
              <Box
                border="standard"
                borderRadius="large"
                padding={[2, 3, 4]}
                marginBottom={4}
              >
                <HistoryStepper
                  sections={estate.progress.steps.map((step, i) => {
                    const isComplete = step.completedDate != null
                    const title = step.description ?? ''
                    const date = formatDate(step.completedDate)
                    const action =
                      step.action?.url && step.action.label
                        ? step.action
                        : undefined
                    const hasDetail = !!(step.information || action)
                    const status = formatMessage(
                      isComplete ? em.statusFinished : em.stepNotCompleted,
                    )
                    const detail = step.information ? (
                      <AlertMessage
                        type="info"
                        message={step.information}
                        action={
                          action?.url && action.label ? (
                            <LinkButton
                              to={action.url}
                              text={action.label}
                              variant="text"
                              icon="open"
                            />
                          ) : undefined
                        }
                      />
                    ) : (
                      action?.url &&
                      action.label && (
                        <LinkButton
                          to={action.url}
                          text={action.label}
                          variant="text"
                          icon="open"
                        />
                      )
                    )

                    return (
                      <HistorySection
                        key={i}
                        theme={FormStepperThemes.BLUE}
                        section={title}
                        sectionIndex={i}
                        date={date}
                        isComplete={isComplete}
                        isLast={i === (estate.progress?.steps?.length ?? 0) - 1}
                        customSection={
                          title && hasDetail ? (
                            <AccordionItem
                              id={`timeline-step-${i}`}
                              label={
                                <Text fontWeight="semiBold" as="span">
                                  {title}{' '}
                                  <VisuallyHidden>{status}</VisuallyHidden>
                                </Text>
                              }
                              iconVariant="small"
                            >
                              {detail}
                            </AccordionItem>
                          ) : title ? (
                            <Text as="h3" fontWeight="semiBold" lineHeight="lg">
                              {title} <VisuallyHidden>{status}</VisuallyHidden>
                            </Text>
                          ) : (
                            <Box>{detail}</Box>
                          )
                        }
                      />
                    )
                  })}
                />
              </Box>
            </>
          )}

          {!!estate.inheritors?.length && (
            <>
              <Text
                as="h2"
                variant="eyebrow"
                color="purple400"
                marginBottom={2}
              >
                {formatMessage(em.tabHeirs)}
              </Text>
              <Box marginBottom={4}>
                <T.Table>
                  <T.Head>
                    <T.Row>
                      <T.HeadData>{formatMessage(em.heirName)}</T.HeadData>
                      <T.HeadData>
                        {formatMessage(em.heirNationalId)}
                      </T.HeadData>
                      <T.HeadData>{formatMessage(em.heirRelation)}</T.HeadData>
                    </T.Row>
                  </T.Head>
                  <T.Body>
                    {estate.inheritors.map((heir, i) => (
                      <T.Row key={i}>
                        <T.Data>{heir.name}</T.Data>
                        <T.Data>{heir.nationalId}</T.Data>
                        <T.Data>{heir.relation?.text}</T.Data>
                      </T.Row>
                    ))}
                  </T.Body>
                </T.Table>
              </Box>
            </>
          )}

          {latestDocuments.length > 0 && (
            <>
              <Text
                as="h2"
                variant="eyebrow"
                color="purple400"
                marginBottom={2}
              >
                {formatMessage(m.estatesFiles)}
              </Text>
              <Box border="standard" borderRadius="large" padding={3}>
                <Stack space={2}>
                  {latestDocuments.map((doc, i) => (
                    <EstateDocumentCard
                      key={doc.islandIsDocumentId ?? i}
                      document={doc}
                      onView={setActivePdf}
                    />
                  ))}
                </Stack>
                <Box marginTop={3} display="flex" justifyContent="center">
                  <LinkButton
                    to={EstatesPaths.EstatesFiles.replace(':id', id ?? '')}
                    text={formatMessage(em.seeFiles)}
                    icon="arrowForward"
                    variant="text"
                  />
                </Box>
              </Box>
            </>
          )}
        </>
      )}

      <PdfModal
        url={activePdf?.url}
        onClose={() => setActivePdf(null)}
        aria-label={activePdf?.title || formatMessage(m.view)}
        title={activePdf?.title}
      />
    </IntroWrapper>
  )
}

export default EstateDetail
