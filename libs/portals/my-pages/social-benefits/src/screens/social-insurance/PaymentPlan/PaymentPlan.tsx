import {
  AlertMessage,
  Box,
  Divider,
  Stack,
  Text,
} from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import { SOCIAL_INSURANCE_NAMESPACE } from '../../../lib/messages'
import { Problem } from '@island.is/react-spa/shared'
import {
  CardLoader,
  IntroWrapper,
  LinkButton,
  UserInfoLine,
  amountFormat,
  m as coreMessages,
} from '@island.is/portals/my-pages/core'
import { Features, useFeatureFlag } from '@island.is/react/feature-flags'
import { m } from '../../../lib/messages'
import { PaymentGroupTable } from '../../../components'
import { useGetPreviousPaymentsQuery } from './PaymentPlan.generated'

// TODO: Remove once TR has fixed the next/previous payment amounts on their side
const PAYMENT_PLAN_SUMMARY_HIDDEN_FLAG =
  'isServicePortalSocialInsurancePaymentPlanSummaryHidden'

// Greiðsluáætlun
const PaymentPlan = () => {
  useNamespaces(SOCIAL_INSURANCE_NAMESPACE)
  const { formatMessage } = useLocale()

  const { value: isPaymentPlanInProgress, loading: flagLoading } =
    useFeatureFlag(
      Features.servicePortalSocialInsurancePaymentPlanInProgress,
      false,
    )

  const { value: isSummaryHidden, loading: summaryFlagLoading } =
    useFeatureFlag(PAYMENT_PLAN_SUMMARY_HIDDEN_FLAG, false)

  const { data, loading, error } = useGetPreviousPaymentsQuery({
    skip: flagLoading || isPaymentPlanInProgress,
  })

  const showIntro = !flagLoading && !loading && !data?.socialInsurancePayments

  return (
    <Box>
      <IntroWrapper
        title={formatMessage(coreMessages.paymentPlan)}
        intro={
          showIntro
            ? formatMessage(coreMessages.socialInsuranceMaintenanceDescription)
            : undefined
        }
        serviceProvider={{
          slug: 'tryggingastofnun',
          tooltip: formatMessage(coreMessages.socialInsuranceTooltip),
        }}
      >
        {flagLoading || summaryFlagLoading ? (
          <CardLoader />
        ) : isPaymentPlanInProgress ? (
          <AlertMessage
            type="info"
            title={formatMessage(coreMessages.paymentPlan)}
            message={formatMessage(m.paymentPlanInProgress)}
          />
        ) : error && !loading ? (
          <Problem error={error} noBorder={false} />
        ) : !error && !loading && !data?.socialInsurancePayments ? (
          <Problem
            type="no_data"
            noBorder={false}
            title={formatMessage(coreMessages.noData)}
            message={formatMessage(coreMessages.noDataFoundDetail)}
            imgSrc="./assets/images/sofa.svg"
          />
        ) : (
          <>
            <Box>
              {!isSummaryHidden && (
                <Stack space={1}>
                  <UserInfoLine
                    label={formatMessage(m.nextPayment)}
                    content={
                      data?.socialInsurancePayments?.nextPayment
                        ? amountFormat(
                            data?.socialInsurancePayments?.nextPayment,
                          )
                        : ' 0 kr.'
                    }
                    loading={loading}
                  />
                  <Divider />
                  <UserInfoLine
                    label={formatMessage(m.previousMonthsPayment)}
                    content={
                      data?.socialInsurancePayments?.previousPayment
                        ? amountFormat(
                            data?.socialInsurancePayments?.previousPayment,
                          )
                        : ' 0 kr.'
                    }
                    loading={loading}
                  />
                  <Divider />
                </Stack>
              )}

              <Text
                marginTop={isSummaryHidden ? 0 : [2, 2, 6]}
                marginBottom={2}
                variant="h5"
              >
                {formatMessage(m.paymentPlanPeriod)}
              </Text>

              <PaymentGroupTable />
            </Box>
            <Box>
              <Text variant="small" marginTop={5} marginBottom={2}>
                {formatMessage(m.maintenanceFooter)}{' '}
                {formatMessage(m.maintenanceFooterLink, {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  link: (str: any) => (
                    <LinkButton
                      to={formatMessage(m.maintenanceFooterLinkUrl)}
                      text={str ?? ''}
                      variant="text"
                    />
                  ),
                })}
              </Text>
              <Text variant="small" marginBottom={2}>
                {formatMessage(m.maintenanceFooterTemporaryWarning)}
              </Text>
            </Box>
          </>
        )}
      </IntroWrapper>
    </Box>
  )
}

export default PaymentPlan
