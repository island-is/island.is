import { useState } from 'react'
import { MessageDescriptor } from 'react-intl'
import { useNavigate } from 'react-router-dom'

import { DirectorateOfEqualityServiceProviderApplicationStatus } from '@island.is/api/schema'
import {
  AlertMessage,
  Box,
  Button,
  GridColumn,
  GridRow,
  Inline,
  Input,
  InputError,
  RadioButton,
  SkeletonLoader,
  Stack,
  Text,
  toast,
} from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  formatDate,
  IntroWrapper,
  JAFNRETTISSTOFA_SLUG,
  LinkButton,
  m as coreMessages,
} from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'

import { StepButtons } from '../../components/StepButtons/StepButtons'
import { StepHeading } from '../../components/StepHeading/StepHeading'
import { NAMESPACE } from '../../lib/constants'
import {
  CONTACT_EMAIL_MAX_LENGTH,
  isValidContactEmail,
} from '../../lib/contactEmail'
import { messages } from '../../lib/messages'
import { DirectorateOfEqualityPaths } from '../../lib/paths'
import {
  useDirectorateOfEqualityApplyServiceProviderMutation,
  useDirectorateOfEqualityServiceProviderApplicationSummaryQuery,
} from './ApplyServiceProvider.generated'

const PAYROLL_SYSTEM_MAX_LENGTH = 256
const TOTAL_STEPS = 2
const HEADING_ID = 'apply-service-provider-step'

// Guidance only: a "Nei" points the company to an API key for its own
// filings, but never stops it from applying. The answers are not sent.
const QUESTIONS: ReadonlyArray<{ id: string; label: MessageDescriptor }> = [
  { id: 'on-behalf', label: messages.applyServiceProviderQuestionOnBehalf },
  { id: 'payroll', label: messages.applyServiceProviderQuestionPayroll },
  { id: 'delegation', label: messages.applyServiceProviderQuestionDelegation },
]

type Answer = 'yes' | 'no'

const ApplyServiceProvider = () => {
  useNamespaces(NAMESPACE)
  const { formatMessage } = useLocale()
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [answers, setAnswers] = useState<Record<string, Answer>>({})
  const [showAnswersError, setShowAnswersError] = useState(false)
  const [payrollSystemName, setPayrollSystemName] = useState('')
  const [showError, setShowError] = useState(false)
  // DMR accepts an application without one, but then the company never
  // hears the decision, so the form asks for it.
  const [contactEmail, setContactEmail] = useState('')
  const [showEmailError, setShowEmailError] = useState(false)
  const allAnswered = QUESTIONS.every(({ id }) => answers[id])
  const anyNo = QUESTIONS.some(({ id }) => answers[id] === 'no')

  const { data, loading, error, refetch } =
    useDirectorateOfEqualityServiceProviderApplicationSummaryQuery({
      fetchPolicy: 'network-only',
      // Reports loading during the refetch after a submission, so the form
      // stays closed until the new application shows as pending.
      notifyOnNetworkStatusChange: true,
    })
  const summary = data?.directorateOfEqualityServiceProviderApplicationSummary
  // Being a provider comes from the live provider record: a revoked
  // provider can apply again, and one Jafnréttisstofa created directly has
  // no application. The newest application only says whether one is
  // pending or was rejected.
  const isServiceProvider = summary?.isServiceProvider ?? false
  const latest = summary?.latestApplication ?? null
  const isPending =
    !isServiceProvider &&
    latest?.status ===
      DirectorateOfEqualityServiceProviderApplicationStatus.PENDING
  const isRejected =
    !isServiceProvider &&
    latest?.status ===
      DirectorateOfEqualityServiceProviderApplicationStatus.REJECTED
  const canApply =
    !loading && !error && !!summary && !isServiceProvider && !isPending

  const [apply, { loading: applying }] =
    useDirectorateOfEqualityApplyServiceProviderMutation({
      // The outcome is reported before the page refreshes, so a failed
      // refresh cannot replace it; that failure shows as the page's own
      // load error instead.
      onCompleted: (result) => {
        const { success, errorMessage } =
          result.applyDirectorateOfEqualityServiceProvider
        if (!success) {
          toast.error(errorMessage ?? formatMessage(messages.mutationError))
          return
        }
        toast.success(formatMessage(messages.applyServiceProviderSubmitted))
        setPayrollSystemName('')
        setContactEmail('')
        setAnswers({})
        setStep(1)
        refetch().catch(() => undefined)
      },
      onError: () => toast.error(formatMessage(messages.mutationError)),
    })

  const handleForward = () => {
    if (!allAnswered) {
      setShowAnswersError(true)
      return
    }
    setStep(2)
  }

  const handleSubmit = () => {
    const trimmed = payrollSystemName.trim()
    const email = contactEmail.trim()
    const nameMissing = !trimmed
    const emailInvalid = !isValidContactEmail(email)
    setShowError(nameMissing)
    setShowEmailError(emailInvalid)
    if (nameMissing || emailInvalid) {
      return
    }
    apply({
      variables: {
        input: { payrollSystemName: trimmed, contactEmail: email },
      },
    })
  }

  return (
    <IntroWrapper
      desktopContentSpan="10/12"
      title={formatMessage(messages.applyServiceProviderTitle)}
      intro={formatMessage(messages.applyServiceProviderIntro)}
      serviceProvider={{
        slug: JAFNRETTISSTOFA_SLUG,
        tooltip: formatMessage(coreMessages.equalityTooltip),
      }}
    >
      <GridRow marginTop={2}>
        <GridColumn span={['12/12', '12/12', '12/12', '9/12']}>
          {loading && <SkeletonLoader height={72} repeat={1} />}
          {!loading && error && <Problem error={error} noBorder={false} />}
          <Stack space={3}>
            {latest && isPending && (
              <AlertMessage
                type="info"
                title={formatMessage(messages.applyServiceProviderPendingTitle)}
                message={[
                  formatMessage(messages.applyServiceProviderPendingMessage, {
                    payrollSystem: latest.payrollSystemName,
                    date: formatDate(latest.createdAt),
                  }),
                  latest.contactEmail &&
                    formatMessage(messages.applyServiceProviderPendingEmail, {
                      email: latest.contactEmail,
                    }),
                ]
                  .filter(Boolean)
                  .join(' ')}
              />
            )}
            {isServiceProvider && (
              <AlertMessage
                type="success"
                title={formatMessage(
                  messages.applyServiceProviderRegisteredTitle,
                )}
                message={formatMessage(
                  messages.applyServiceProviderRegisteredMessage,
                )}
              />
            )}
            {latest && isRejected && (
              <AlertMessage
                type="warning"
                title={formatMessage(
                  messages.applyServiceProviderRejectedTitle,
                )}
                message={
                  latest.rejectionReason
                    ? formatMessage(
                        messages.applyServiceProviderRejectedReason,
                        { reason: latest.rejectionReason },
                      )
                    : formatMessage(
                        messages.applyServiceProviderRejectedMessage,
                      )
                }
              />
            )}
            {canApply && (
              <StepHeading
                id={HEADING_ID}
                step={step}
                total={TOTAL_STEPS}
                title={
                  step === 2
                    ? formatMessage(messages.applyServiceProviderFormTitle)
                    : undefined
                }
              />
            )}
            {canApply && step === 1 && (
              <Stack space={3}>
                {QUESTIONS.map((question) => (
                  <div
                    key={question.id}
                    role="radiogroup"
                    aria-labelledby={`apply-question-${question.id}`}
                  >
                    <Text
                      id={`apply-question-${question.id}`}
                      variant="h5"
                      marginBottom={1}
                    >
                      {formatMessage(question.label)}
                    </Text>
                    <Inline space={3}>
                      {(['yes', 'no'] as const).map((answer) => (
                        <RadioButton
                          key={answer}
                          id={`apply-question-${question.id}-${answer}`}
                          name={`apply-question-${question.id}`}
                          value={answer}
                          label={formatMessage(
                            answer === 'yes'
                              ? messages.applyServiceProviderYes
                              : messages.applyServiceProviderNo,
                          )}
                          checked={answers[question.id] === answer}
                          onChange={() => {
                            setAnswers((current) => ({
                              ...current,
                              [question.id]: answer,
                            }))
                            setShowAnswersError(false)
                          }}
                        />
                      ))}
                    </Inline>
                  </div>
                ))}
                <div role="alert">
                  {showAnswersError && (
                    <InputError
                      id="apply-questions-error"
                      errorMessage={formatMessage(
                        messages.applyServiceProviderQuestionsError,
                      )}
                    />
                  )}
                </div>
                {anyNo && (
                  <AlertMessage
                    type="warning"
                    title={formatMessage(
                      messages.applyServiceProviderGuidanceTitle,
                    )}
                    message={
                      <Stack space={2}>
                        <Text variant="small">
                          {formatMessage(
                            messages.applyServiceProviderGuidanceMessage,
                          )}
                        </Text>
                        <LinkButton
                          to={DirectorateOfEqualityPaths.CreateApiKey}
                          text={formatMessage(
                            messages.applyServiceProviderGuidanceLink,
                          )}
                          variant="text"
                          icon="arrowForward"
                        />
                      </Stack>
                    }
                  />
                )}
              </Stack>
            )}
            {canApply && step === 2 && (
              <Stack space={2}>
                <Input
                  name="payroll-system-name"
                  label={formatMessage(
                    messages.applyServiceProviderPayrollLabel,
                  )}
                  placeholder={formatMessage(
                    messages.applyServiceProviderPayrollPlaceholder,
                  )}
                  value={payrollSystemName}
                  onChange={(event) => {
                    setPayrollSystemName(event.target.value)
                    setShowError(false)
                  }}
                  hasError={showError}
                  errorMessage={
                    showError
                      ? formatMessage(messages.applyServiceProviderPayrollError)
                      : undefined
                  }
                  backgroundColor="blue"
                  size="sm"
                  maxLength={PAYROLL_SYSTEM_MAX_LENGTH}
                  required
                />
                <Input
                  name="contact-email"
                  type="email"
                  label={formatMessage(messages.applyServiceProviderEmailLabel)}
                  placeholder={formatMessage(
                    messages.applyServiceProviderEmailPlaceholder,
                  )}
                  value={contactEmail}
                  onChange={(event) => {
                    setContactEmail(event.target.value)
                    setShowEmailError(false)
                  }}
                  hasError={showEmailError}
                  errorMessage={
                    showEmailError
                      ? formatMessage(messages.applyServiceProviderEmailError)
                      : undefined
                  }
                  backgroundColor="blue"
                  size="sm"
                  maxLength={CONTACT_EMAIL_MAX_LENGTH}
                  required
                />
              </Stack>
            )}
          </Stack>
        </GridColumn>
      </GridRow>
      <Box>
        <StepButtons
          back={
            <Button
              variant="ghost"
              size="small"
              preTextIcon="arrowBack"
              disabled={applying}
              onClick={() =>
                canApply && step === 2
                  ? setStep(1)
                  : navigate(DirectorateOfEqualityPaths.ServiceProviders)
              }
            >
              {formatMessage(coreMessages.goBack)}
            </Button>
          }
          forward={
            canApply && step === 1 ? (
              <Button size="small" onClick={handleForward}>
                {formatMessage(coreMessages.forward)}
              </Button>
            ) : canApply ? (
              <Button
                size="small"
                loading={applying}
                disabled={applying}
                onClick={handleSubmit}
              >
                {formatMessage(messages.applyServiceProviderSubmit)}
              </Button>
            ) : undefined
          }
        />
      </Box>
    </IntroWrapper>
  )
}

export default ApplyServiceProvider
