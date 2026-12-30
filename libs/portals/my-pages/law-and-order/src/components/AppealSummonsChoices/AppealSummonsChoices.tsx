import {
  LawAndOrderAppealSummonsChoice,
  LawAndOrderAppealSummonsRole,
} from '@island.is/api/schema'
import {
  Box,
  Button,
  GridColumn,
  RadioButton,
  SkeletonLoader,
  Stack,
  Text,
  toast,
} from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import { Problem } from '@island.is/react-spa/shared'
import { SelectController } from '@island.is/shared/form-fields'
import { Dispatch, SetStateAction, useId } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { appealSummonsRoleMessages } from '../../lib/appealSummonsRoleMessages'
import { messages } from '../../lib/messages'
import {
  useGetCourtOfAppealsLawyersQuery,
  usePostAppealSummonsChoiceMutation,
} from '../../screens/AppealSummons/AppealSummons.generated'

interface Props {
  caseId: string
  role: LawAndOrderAppealSummonsRole
  choice?: LawAndOrderAppealSummonsChoice
  popUp?: {
    setPopUp: Dispatch<SetStateAction<boolean>>
  }
  refetch?: () => void
}

interface FormData {
  choice?: LawAndOrderAppealSummonsChoice
  lawyersNationalId?: string
}

const AppealSummonsChoices = ({
  caseId,
  role,
  choice,
  popUp,
  refetch,
}: Props) => {
  useNamespaces('sp.law-and-order')
  const { formatMessage, lang } = useLocale()
  const text = appealSummonsRoleMessages[role]

  const { data, loading, error } = useGetCourtOfAppealsLawyersQuery({
    variables: { input: { role }, locale: lang },
  })
  const lawyers = data?.lawAndOrderCourtOfAppealsLawyers?.lawyers
  const choices = data?.lawAndOrderCourtOfAppealsLawyers?.choices

  const methods = useForm<FormData>({ defaultValues: { choice } })
  const titleId = useId()
  const selectedChoice = methods.watch('choice')

  const [postChoice, { loading: postLoading }] =
    usePostAppealSummonsChoiceMutation({
      onError: () => {
        toast.error(formatMessage(messages.registrationError))
      },
      onCompleted: (result) => {
        if (!result.lawAndOrderAppealSummonsChoicePost) {
          toast.error(formatMessage(messages.registrationError))
          return
        }
        popUp?.setPopUp(false)
        toast.success(formatMessage(messages.registrationCompleted))
        refetch?.()
      },
    })

  const onSubmit = (form: FormData) => {
    if (!form.choice) return

    if (
      form.choice === LawAndOrderAppealSummonsChoice.CHOOSE &&
      !form.lawyersNationalId
    ) {
      methods.setError('lawyersNationalId', {
        message: formatMessage(text.required),
      })
      return
    }

    postChoice({
      variables: {
        input: {
          caseId,
          choice: form.choice,
          lawyersNationalId:
            form.choice === LawAndOrderAppealSummonsChoice.CHOOSE
              ? form.lawyersNationalId
              : undefined,
        },
        locale: lang,
      },
    })
  }

  const submitButton = (
    <Button
      type="submit"
      size="small"
      disabled={
        !selectedChoice || methods.formState.isSubmitting || postLoading
      }
      loading={postLoading}
    >
      {formatMessage(messages.confirm)}
    </Button>
  )

  return (
    <Box marginTop={popUp ? 0 : 5}>
      {popUp ? (
        <Text id={titleId} as="h2" variant="h3" marginBottom={1}>
          {formatMessage(text.title)}
        </Text>
      ) : (
        <Text
          id={titleId}
          as="h2"
          variant="eyebrow"
          color="purple400"
          marginBottom={3}
        >
          {formatMessage(text.title)}
        </Text>
      )}
      {!loading && error && <Problem size="small" />}
      {loading ? (
        <SkeletonLoader height={24} repeat={2} space={4} />
      ) : (
        <FormProvider {...methods}>
          <form onSubmit={methods.handleSubmit(onSubmit)}>
            <Box role="group" aria-labelledby={titleId}>
              <Stack space={3}>
                {choices?.map((item) => (
                  <Box key={item.cacheId}>
                    <RadioButton
                      name="choice"
                      id={item.cacheId}
                      value={item.id ?? ''}
                      label={item.label ?? ''}
                      checked={item.id === selectedChoice}
                      onChange={({ target }) => {
                        methods.setValue(
                          'choice',
                          target.value as LawAndOrderAppealSummonsChoice,
                        )
                        methods.setValue('lawyersNationalId', undefined)
                        methods.clearErrors('lawyersNationalId')
                      }}
                    />
                    {item.id === LawAndOrderAppealSummonsChoice.CHOOSE &&
                      selectedChoice ===
                        LawAndOrderAppealSummonsChoice.CHOOSE &&
                      lawyers && (
                        <GridColumn
                          paddingTop={2}
                          span={
                            popUp
                              ? '12/12'
                              : ['12/12', '12/12', '10/12', '6/8', '4/8']
                          }
                        >
                          <SelectController
                            id="appeal-summons-lawyer"
                            name="lawyersNationalId"
                            isClearable
                            isSearchable
                            size="xs"
                            label={formatMessage(text.list)}
                            placeholder={formatMessage(text.placeholder)}
                            options={lawyers.map((lawyer) => ({
                              label: lawyer.title ?? '',
                              value: lawyer.nationalId,
                            }))}
                            onSelect={(selected) => {
                              if (selected?.value) {
                                methods.setValue(
                                  'lawyersNationalId',
                                  selected.value,
                                )
                                methods.clearErrors('lawyersNationalId')
                              }
                            }}
                            error={
                              methods.formState.errors.lawyersNationalId
                                ?.message
                            }
                            required
                          />
                        </GridColumn>
                      )}
                  </Box>
                ))}

                {!error &&
                  (popUp ? (
                    <Box
                      display="flex"
                      justifyContent="spaceBetween"
                      marginTop={2}
                    >
                      <Button
                        type="button"
                        size="small"
                        variant="ghost"
                        onClick={() => popUp.setPopUp(false)}
                      >
                        {formatMessage(messages.cancel)}
                      </Button>
                      {submitButton}
                    </Box>
                  ) : (
                    <Box>{submitButton}</Box>
                  ))}
              </Stack>
            </Box>
          </form>
        </FormProvider>
      )}
    </Box>
  )
}

export default AppealSummonsChoices
