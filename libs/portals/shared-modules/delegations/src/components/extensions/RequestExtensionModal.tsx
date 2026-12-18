import { useEffect, useMemo, useState } from 'react'
import addDays from 'date-fns/addDays'
import max from 'date-fns/max'
import startOfDay from 'date-fns/startOfDay'

import { Box, DatePicker, Input, Text, toast } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { Modal } from '@island.is/react/components'
import { m as coreMessages } from '@island.is/portals/core'

import { m } from '../../lib/messages'
import { defaultExtendedValidTo } from '../../lib/expiry'
import { getCreateRequestErrorMessage } from '../../lib/delegationRequestErrors'
import { DelegationsFormFooter } from '../delegations/DelegationsFormFooter'
import {
  AuthDelegationRequestsOutgoingDocument,
  useCreateAuthDelegationExtensionRequestMutation,
} from '../delegationRequests/DelegationRequests.generated'
import { ExtensionScopesTable } from './ExtensionScopesTable'
import { PersonSection } from './PersonSection'
import { ExtendablePerson, getExtendableScopes, toExtensionRow } from './types'

/** The holder asks the grantor to extend the scopes that are running out. */
export const RequestExtensionModal = ({
  person,
  onClose,
}: {
  person: ExtendablePerson | null
  onClose: () => void
}) => {
  const { formatMessage, lang } = useLocale()
  const scopes = useMemo(() => getExtendableScopes(person), [person])

  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [validTo, setValidTo] = useState<Date | null>(null)
  const [reason, setReason] = useState('')

  useEffect(() => {
    if (!person) return
    setSelected(Object.fromEntries(scopes.map((scope) => [scope.name, true])))
    setValidTo(
      defaultExtendedValidTo(
        max(scopes.map((scope) => new Date(scope.validTo ?? 0))),
      ),
    )
    setReason('')
  }, [person, scopes])

  const selectedScopes = scopes.filter((scope) => selected[scope.name])
  const minValidTo = addDays(
    max([
      startOfDay(new Date()),
      ...selectedScopes.map((scope) => new Date(scope.validTo ?? 0)),
    ]),
    1,
  )

  const [createExtensionRequest, { loading }] =
    useCreateAuthDelegationExtensionRequestMutation({
      refetchQueries: [{ query: AuthDelegationRequestsOutgoingDocument }],
    })

  const onSubmit = async () => {
    if (!person || !validTo || selectedScopes.length === 0) return
    try {
      await createExtensionRequest({
        variables: {
          input: {
            toGranterNationalId: person.nationalId,
            reason: reason.trim() || null,
            scopes: selectedScopes.map((scope) => ({
              scopeName: scope.name,
              validTo,
            })),
          },
        },
      })
      toast.success(
        formatMessage(m.requestExtensionSent, { name: person.name }),
      )
      onClose()
    } catch (error) {
      toast.error(formatMessage(getCreateRequestErrorMessage(error)))
    }
  }

  return (
    <Modal
      id="request-extension-modal"
      label={formatMessage(m.requestExtension)}
      title={formatMessage(m.requestExtension)}
      eyebrow={formatMessage(coreMessages.digitalDelegations)}
      isVisible={person !== null}
      onClose={onClose}
      closeButtonLabel={formatMessage(m.closeModal)}
    >
      {person && (
        <>
          <Box
            display="flex"
            flexDirection="column"
            rowGap={[3, 3, 4]}
            marginTop={2}
          >
            <Text>
              {formatMessage(m.requestExtensionIntro, { name: person.name })}
            </Text>

            <PersonSection
              title={formatMessage(m.delegationGrantor)}
              name={person.name}
              nationalId={person.nationalId}
            />

            <Box display="flex" flexDirection="column" rowGap={2}>
              <Text variant="h5">{formatMessage(m.expiringScopesTitle)}</Text>
              <ExtensionScopesTable
                rows={scopes.map((scope) => ({
                  ...toExtensionRow(scope),
                  requiresConfirmation: false,
                }))}
                selected={selected}
                onToggle={(name) =>
                  setSelected((prev) => ({ ...prev, [name]: !prev[name] }))
                }
              />
            </Box>

            <Box display="flex" flexDirection="column" rowGap={2}>
              <Text variant="h5">{formatMessage(m.headerNewValidTo)}</Text>
              <Box style={{ maxWidth: 240 }}>
                <DatePicker
                  name="extension-valid-to"
                  locale={lang}
                  minDate={minValidTo}
                  placeholderText={formatMessage(m.headerNewValidTo)}
                  selected={validTo ?? undefined}
                  handleChange={(date) => setValidTo(date)}
                  size="sm"
                  backgroundColor="blue"
                  required
                />
              </Box>
            </Box>

            <Input
              name="extension-reason"
              label={formatMessage(m.extensionReasonLabel)}
              placeholder={formatMessage(m.extensionReasonPlaceholder)}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={1024}
              backgroundColor="blue"
              size="xs"
            />
          </Box>

          <Box position="sticky" bottom={0} background="white">
            <DelegationsFormFooter
              loading={loading}
              disabled={
                selectedScopes.length === 0 || !validTo || validTo < minValidTo
              }
              divider={false}
              showShadow={false}
              onCancel={onClose}
              onConfirm={onSubmit}
              confirmIcon="checkmark"
              confirmLabel={formatMessage(m.requestConfirmButtonLabel)}
              containerPaddingBottom={[3, 3, 4]}
            />
          </Box>
        </>
      )}
    </Modal>
  )
}
