import {
  HealthDirectoratePrescriptionRenewalBlockedReason,
  HealthDirectoratePrescriptionRenewalStatus,
} from '@island.is/api/schema'
import {
  AlertMessage,
  Box,
  Button,
  GridColumn,
  GridContainer,
  GridRow,
  ModalBase,
  Select,
  Text,
  toast,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { m } from '@island.is/portals/my-pages/core'
import cn from 'classnames'
import React, { useState, useEffect } from 'react'
import { messages } from '../../../../lib/messages'
import { TextMarkdown } from '../../../../components/TextMarkdown/TextMarkdown'
import { PrescriptionItem } from '../../../../utils/types'
import {
  useGetPrescriptionRenewalTargetsLazyQuery,
  usePostPrescriptionRenewalMutation,
} from '../../Prescriptions.generated'
import * as styles from './RenewPrescriptionModal.css'

type RenewalRecipient = {
  nodeId: string
  groupId: number
  treatmentId?: string | null
}

const recipientKey = (recipient: RenewalRecipient) =>
  recipient.treatmentId
    ? `${recipient.groupId}:${recipient.nodeId}:${recipient.treatmentId}`
    : `${recipient.groupId}:${recipient.nodeId}`

const recipientFromKey = (value: string): RenewalRecipient => {
  const [groupId, nodeId, ...treatmentIdParts] = value.split(':')
  const treatmentId = treatmentIdParts.join(':')
  return {
    groupId: Number(groupId),
    nodeId,
    ...(treatmentId ? { treatmentId } : {}),
  }
}

interface Props {
  id: string
  activePrescription: PrescriptionItem
  toggleClose?: boolean
  isVisible: boolean
  setVisible: (isVisible: boolean) => void
  setActivePrescription: (prescription: PrescriptionItem | null) => void
}

const RenewPrescriptionModal: React.FC<Props> = ({
  activePrescription,
  toggleClose,
  isVisible,
  setVisible,
  setActivePrescription,
}) => {
  const { formatMessage } = useLocale()
  const columnWidth = '7/12'
  const titleWidth = '5/12'
  const modulusCalculations = (index: number) => {
    return index % 2 === 0
  }
  const [modalVisible, setModalVisible] = useState<boolean>(isVisible ?? false)
  const [selectedTarget, setSelectedTarget] = useState<RenewalRecipient | null>(
    null,
  )

  useEffect(() => {
    setModalVisible(isVisible)
  }, [isVisible])

  const [
    fetchTargets,
    { data: targetsData, loading: targetsLoading, called: targetsCalled },
  ] = useGetPrescriptionRenewalTargetsLazyQuery({ fetchPolicy: 'network-only' })

  useEffect(() => {
    if (isVisible && activePrescription.id) {
      fetchTargets({ variables: { prescriptionId: activePrescription.id } })
    }
  }, [isVisible, activePrescription.id, fetchTargets])

  const renewalTargets =
    targetsData?.healthDirectoratePrescriptionRenewalTargetsResult
  const targets = renewalTargets?.targets ?? []
  const recipientsPending = !targetsCalled || targetsLoading
  const emptyTargetMessage =
    renewalTargets?.blockedReason ===
    HealthDirectoratePrescriptionRenewalBlockedReason.NoHealthClinic
      ? messages.prescriptionBlockedNoHealthClinic
      : renewalTargets?.blockedReason ===
          HealthDirectoratePrescriptionRenewalBlockedReason.RecipientExcludesAtc
        ? messages.prescriptionBlockedRecipientExcludesAtc
        : messages.renewalNoTarget
  const targetOptions = targets.map((t) => ({
    label: t.name,
    value: recipientKey(t),
  }))
  const selectedOption =
    selectedTarget !== null
      ? targetOptions.find((o) => o.value === recipientKey(selectedTarget)) ??
        null
      : targetOptions[0] ?? null

  const [postRenewal, { loading }] = usePostPrescriptionRenewalMutation({
    refetchQueries: ['GetMedicinePrescriptions'],
  })

  const data = [
    {
      title: formatMessage(messages.medicineName),
      value: activePrescription.name ?? '',
    },
    {
      title: formatMessage(messages.type),
      value: activePrescription?.type ?? '',
    },
    {
      title: formatMessage(messages.usedFor),
      value: activePrescription.indication ?? '',
    },
    {
      title: formatMessage(messages.usage),
      value: activePrescription.dosageInstructions ?? '',
    },
    {
      title: formatMessage(messages.prescribedAmount),
      value: activePrescription.totalPrescribedAmount ?? '',
    },
  ]

  const closeModal = () => {
    setModalVisible(false)
    setVisible(false)
    setActivePrescription(null)
    setSelectedTarget(null)
  }

  const submitForm = async () => {
    if (activePrescription.id == null) {
      toast.error(formatMessage(messages.renewalInvalidPrescription))
      return
    }

    const active = selectedTarget ?? targets[0] ?? null

    try {
      const data = await postRenewal({
        variables: {
          input: {
            id: activePrescription.id,
            ...(active
              ? {
                  nodeId: active.nodeId,
                  groupId: active.groupId,
                  ...(active.treatmentId
                    ? { treatmentId: active.treatmentId }
                    : {}),
                }
              : {}),
          },
        },
      })
      if (data) {
        closeModal()
        toast.success(formatMessage(messages.renewalRequestSent))
      }
    } catch {
      const errorMessage = formatMessage(messages.renewalRequestError)
      toast.error(errorMessage)
    }
  }

  return (
    <ModalBase
      baseId={'renewPrescriptionModal'}
      isVisible={modalVisible}
      initialVisibility={false}
      onVisibilityChange={(visibility) => {
        if (!visibility) {
          closeModal()
        }
      }}
      toggleClose={toggleClose}
      removeOnClose
      modalLabel={formatMessage(messages.renewalMedicineRequest)}
      className={styles.modal}
    >
      <Box paddingY={[4, 4, 4, 8]} paddingX={[4, 4, 4, 12]}>
        <Box className={styles.closeButton}>
          <Button
            circle
            colorScheme="negative"
            icon="close"
            aria-label={formatMessage(messages.closeModal)}
            onClick={() => {
              closeModal()
            }}
            size="large"
          />
        </Box>
        <Box paddingRight={[3, 3, 3, 0]}>
          <Text variant="h3" marginBottom={[2, 2, 2, 5]}>
            {formatMessage(messages.renewalMedicineRequest)}
          </Text>
        </Box>
        <Box marginBottom={3}>
          <TextMarkdown openLinksInNewTab>
            {formatMessage(messages.renewalMedicineRequestTextWithLink)}
          </TextMarkdown>
        </Box>
        {targetOptions.length > 1 && (
          <Box marginBottom={3}>
            <Select
              name="renewalTarget"
              label={formatMessage(messages.renewalSendTo)}
              options={targetOptions}
              value={selectedOption}
              onChange={(opt) => {
                if (!opt) return
                setSelectedTarget(recipientFromKey(opt.value))
              }}
              backgroundColor="blue"
              size="sm"
            />
          </Box>
        )}
        {!targetsLoading && targetsCalled && targetOptions.length === 0 && (
          <Box marginBottom={3}>
            <AlertMessage
              type="warning"
              message={formatMessage(emptyTargetMessage)}
            />
          </Box>
        )}
        <Text variant="small" fontWeight="medium" marginBottom={1}>
          {formatMessage(messages.medicineInformation)}
        </Text>
        <Box>
          <GridContainer className={styles.grid}>
            <GridRow>
              {data.map((item, i) => (
                <GridColumn key={i} span={'12/12'}>
                  <GridContainer
                    className={cn(styles.innerGrid, {
                      [styles.blue]: modulusCalculations(i),
                    })}
                  >
                    <GridRow>
                      <GridColumn span={titleWidth}>
                        <Box className={styles.titleCol}>
                          <Text fontWeight="semiBold" variant="small" as="span">
                            {item.title}
                          </Text>
                        </Box>
                      </GridColumn>
                      <GridColumn span={columnWidth} className={styles.data}>
                        <Text variant="small">{item.value}</Text>
                      </GridColumn>
                    </GridRow>
                  </GridContainer>
                </GridColumn>
              ))}
            </GridRow>
            {activePrescription.renewalStatus ===
              HealthDirectoratePrescriptionRenewalStatus.Dismissed &&
              activePrescription.renewResponseMessage && (
                <GridRow>
                  <GridColumn span={'12/12'}>
                    <Box marginTop={5}>
                      <AlertMessage
                        type="warning"
                        title={formatMessage(messages.alert)}
                        message={
                          <Text variant="small" whiteSpace="preLine">
                            {activePrescription.renewResponseMessage}
                          </Text>
                        }
                      />
                    </Box>
                  </GridColumn>
                </GridRow>
              )}
            <GridRow>
              <GridColumn span={'12/12'}>
                <Box
                  display="flex"
                  flexDirection="row"
                  justifyContent="spaceBetween"
                  alignItems="center"
                  marginTop={5}
                >
                  <Button size="small" variant="ghost" onClick={closeModal}>
                    {formatMessage(m.buttonCancel)}
                  </Button>

                  <Button
                    size="small"
                    type="submit"
                    loading={loading || recipientsPending}
                    disabled={
                      loading ||
                      recipientsPending ||
                      targetOptions.length === 0
                    }
                    onClick={() => submitForm()}
                  >
                    {formatMessage(messages.renew)}
                  </Button>
                </Box>
              </GridColumn>
            </GridRow>
          </GridContainer>
        </Box>
      </Box>
    </ModalBase>
  )
}

export default RenewPrescriptionModal
