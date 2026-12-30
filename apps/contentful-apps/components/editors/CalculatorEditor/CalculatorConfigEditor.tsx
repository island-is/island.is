import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQuery } from '@apollo/client'
import { FieldExtensionSDK, ValidationError } from '@contentful/app-sdk'
import {
  Button,
  Note,
  Paragraph,
  Stack,
  Tabs,
} from '@contentful/f36-components'
import { PlusIcon } from '@contentful/f36-icons'
import { useSDK } from '@contentful/react-apps-toolkit'
import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'

import type { CalculatorConfig } from '@island.is/tax-calculators'
import { isInputValueField } from '@island.is/tax-calculators'

import type {
  GetTaxCalculatorFieldsForContentfulAppQuery,
  GetTaxCalculatorFieldsForContentfulAppQueryVariables,
} from '../../../graphql/schema'
import { InputSection } from './components/InputSection'
import { OutputSection } from './components/OutputSection'
import { OutputTotalEditor } from './components/OutputTotalEditor'
import {
  calculatorAnnouncements,
  sectionAwareCollision,
  sectionAwareKeyboardCoordinates,
  sectionDragData,
  SortableRow,
} from './components/SortableRow'
import { useCalculatorConfig } from './hooks/useCalculatorConfig'
import { toApiCalculatorType } from './calculatorType'
import {
  InputFieldContract,
  OutputFieldContract,
  toInputContractField,
  toOutputContractField,
} from './contract'
import { hasMetadataValidationError } from './metadataValidation'
import { GET_TAX_CALCULATOR_FIELDS } from './queries'
import { inputTokenOptions, outputTokenOptions } from './tokens'
import { hidden } from './components/CalculatorEditor.css'

export const CalculatorConfigEditor = () => {
  const sdk = useSDK<FieldExtensionSDK>()
  const [calculatorTypeValue, setCalculatorTypeValue] = useState<string>(
    sdk.entry.fields.type?.getValue() ?? '',
  )
  const [activeTab, setActiveTab] = useState('input')
  const [isDisabled, setIsDisabled] = useState(false)
  const [schemaErrors, setSchemaErrors] = useState<ValidationError[]>([])

  /* Transformed drag previews loop with absoluteElements enabled. */
  useEffect(() => {
    sdk.window.startAutoResizer()
    return () => sdk.window.stopAutoResizer()
  }, [sdk.window])

  useEffect(
    () =>
      sdk.entry.fields.type?.onValueChanged((value: string | undefined) =>
        setCalculatorTypeValue(value ?? ''),
      ),
    [sdk.entry.fields.type],
  )

  /* Contentful change subscriptions provide the initial value. */
  useEffect(() => sdk.field.onIsDisabledChanged(setIsDisabled), [sdk.field])
  useEffect(() => sdk.field.onSchemaErrorsChanged(setSchemaErrors), [sdk.field])

  const apiCalculatorType = toApiCalculatorType(calculatorTypeValue)

  const { data, loading, error, refetch } = useQuery<
    GetTaxCalculatorFieldsForContentfulAppQuery,
    GetTaxCalculatorFieldsForContentfulAppQueryVariables
  >(GET_TAX_CALCULATOR_FIELDS, {
    variables: apiCalculatorType ? { type: apiCalculatorType } : undefined,
    skip: !apiCalculatorType,
  })

  const inputContract: InputFieldContract = useMemo(
    () =>
      new Map(
        (data?.taxCalculator.inputFields ?? []).map((field) => {
          const normalized = toInputContractField(field)
          return [normalized.key, normalized]
        }),
      ),
    [data],
  )

  const outputContract: OutputFieldContract = useMemo(
    () =>
      new Map(
        (data?.taxCalculator.outputFields ?? []).map((field) => {
          const normalized = toOutputContractField(field)
          return [normalized.key, normalized]
        }),
      ),
    [data],
  )

  const metadataChecked = Boolean(data) && !loading && !error
  const metadataPending = !metadataChecked

  /* Unverified metadata marks the field invalid but still saves. */
  const metadataUnverified =
    Boolean(calculatorTypeValue) &&
    (!apiCalculatorType || !data || loading || Boolean(error))

  const validateMetadata = useCallback(
    (config: CalculatorConfig) => {
      if (metadataUnverified) return true
      if (!metadataChecked) return false
      return hasMetadataValidationError(config, inputContract, outputContract)
    },
    [metadataUnverified, metadataChecked, inputContract, outputContract],
  )

  const state = useCalculatorConfig(sdk, calculatorTypeValue, {
    validateMetadata,
    isDisabled,
  })

  const inputTokens = useMemo(
    () =>
      metadataChecked
        ? inputTokenOptions(state.inputSections, inputContract)
        : undefined,
    [metadataChecked, state.inputSections, inputContract],
  )
  const allTokens = useMemo(
    () =>
      inputTokens && [
        ...inputTokens,
        ...outputTokenOptions(state.outputSections, outputContract),
      ],
    [inputTokens, state.outputSections, outputContract],
  )

  const sensors = useSensors(
    useSensor(PointerSensor),
    /* Enables keyboard reordering. */
    useSensor(KeyboardSensor, {
      coordinateGetter: sectionAwareKeyboardCoordinates,
    }),
  )

  const usedInputKeys = useMemo(
    () =>
      new Set(
        state.inputSections.flatMap((section) =>
          section.fields
            .filter(isInputValueField)
            .map((field) => field.key)
            .filter(Boolean),
        ),
      ),
    [state.inputSections],
  )

  const findInput = (uid: string) => {
    for (let s = 0; s < state.inputSections.length; s += 1) {
      const index = state.inputSections[s].fields.findIndex(
        (field) => field.uid === uid,
      )
      if (index !== -1) return { section: s, index }
    }
    return undefined
  }

  const findOutput = (uid: string) => {
    for (let s = 0; s < state.outputSections.length; s += 1) {
      const index = state.outputSections[s].fields.findIndex(
        (field) => field.uid === uid,
      )
      if (index !== -1) return { section: s, index }
    }
    return undefined
  }

  const onInputDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    if (active.data.current?.type === 'section') {
      const from = state.inputSections.findIndex((s) => s.key === active.id)
      const to = state.inputSections.findIndex((s) => s.key === over.id)
      if (from !== -1 && to !== -1) state.reorder.inputSection(from, to)
      return
    }
    const from = findInput(String(active.id))
    if (!from) return

    const emptyTarget = String(over.id).startsWith('input-empty-')
    if (emptyTarget) {
      const sectionKey = String(over.id).replace('input-empty-', '')
      const to = state.inputSections.findIndex(
        (section) => section.key === sectionKey,
      )
      if (to === -1) return
      state.moveInputField(from.section, from.index, to, 0)
      return
    }

    const target = findInput(String(over.id))
    if (!target) return
    state.moveInputField(from.section, from.index, target.section, target.index)
  }

  const onOutputDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    if (active.data.current?.type === 'section') {
      const from = state.outputSections.findIndex((s) => s.key === active.id)
      const to = state.outputSections.findIndex((s) => s.key === over.id)
      if (from !== -1 && to !== -1) state.reorder.outputSection(from, to)
      return
    }

    /* Item fields reorder only within their parent array. */
    for (let s = 0; s < state.outputSections.length; s += 1) {
      const fields = state.outputSections[s].fields
      for (let f = 0; f < fields.length; f += 1) {
        const field = fields[f]
        const items = (field.kind === 'value' && field.itemFields) || []
        const fromItem = items.findIndex((item) => item.uid === active.id)
        const toItem = items.findIndex((item) => item.uid === over.id)
        if (fromItem !== -1 && toItem !== -1) {
          state.reorder.outputItemField(s, f, fromItem, toItem)
          return
        }
        if (fromItem !== -1) return
      }
    }

    const from = findOutput(String(active.id))
    if (!from) return

    const emptyTarget = String(over.id).startsWith('output-empty-')
    if (emptyTarget) {
      const sectionKey = String(over.id).replace('output-empty-', '')
      const to = state.outputSections.findIndex(
        (section) => section.key === sectionKey,
      )
      if (to === -1) return
      state.moveOutputField(from.section, from.index, to, 0)
      return
    }

    const target = findOutput(String(over.id))
    if (!target) return
    state.moveOutputField(
      from.section,
      from.index,
      target.section,
      target.index,
    )
  }

  if (!calculatorTypeValue) {
    return (
      <Paragraph>
        Select a calculator type on this entry to configure sections.
      </Paragraph>
    )
  }

  return (
    <Stack flexDirection="column" alignItems="stretch" spacing="spacingM">
      {error && (
        <Note variant="warning">
          Could not load the field list for this calculator type:{' '}
          {error.message} Your work is saved, but the configuration can&apos;t
          be checked until the field list loads — don&apos;t publish before
          then.{' '}
          <Button size="small" variant="secondary" onClick={() => refetch()}>
            Try again
          </Button>
        </Note>
      )}

      {!error && loading && (
        <Note variant="neutral">
          Checking the configuration against this calculator&apos;s fields. Your
          work is saved meanwhile — wait for the check before publishing.
        </Note>
      )}

      {!apiCalculatorType && (
        <Note variant="warning">
          Unknown calculator type &quot;{calculatorTypeValue}&quot; — no field
          list exists for it, so the configuration can&apos;t be checked.
          Don&apos;t publish this entry.
        </Note>
      )}

      {metadataChecked && inputContract.size === 0 && (
        <Note variant="warning">
          This calculator returned no input fields, so there is nothing to place
          in an input section yet.
        </Note>
      )}
      {metadataChecked && outputContract.size === 0 && (
        <Note variant="warning">
          This calculator returned no output fields, so there is nothing to
          place in an output section yet.
        </Note>
      )}

      {schemaErrors.length > 0 && (
        <Note variant="negative">
          Contentful rejects this field&apos;s value. Resolve it before
          publishing.
        </Note>
      )}

      {state.saveError && (
        <Note variant="negative">
          This configuration is invalid and has not been saved.
          {state.topLevelIssues.length > 0 && (
            <> Check: {state.topLevelIssues.join(', ')}</>
          )}
        </Note>
      )}

      {metadataChecked && state.metadataInvalid && (
        <Note variant="warning">
          Some fields are missing required labels or do not match this
          calculator.{' '}
          {state.saveError
            ? 'The calculator'
            : 'Your work is saved, but the calculator'}{' '}
          won&apos;t work on the website until they&apos;re resolved —
          don&apos;t publish before then.
        </Note>
      )}

      <Tabs currentTab={activeTab} onTabChange={setActiveTab}>
        <Tabs.List>
          <Tabs.Tab panelId="input">
            Input form ({state.inputSections.length} sections)
          </Tabs.Tab>
          <Tabs.Tab panelId="output">
            Result ({state.outputSections.length} sections)
          </Tabs.Tab>
        </Tabs.List>

        {/* Preserves markdown undo history across tab switches. */}
        <Tabs.Panel
          id="input"
          forceMount
          className={activeTab === 'input' ? undefined : hidden}
        >
          <DndContext
            sensors={sensors}
            collisionDetection={sectionAwareCollision}
            accessibility={{ announcements: calculatorAnnouncements }}
            onDragEnd={onInputDragEnd}
          >
            <Stack
              flexDirection="column"
              alignItems="stretch"
              spacing="spacingM"
              marginTop="spacingM"
            >
              <SortableContext
                items={state.inputSections.map((section) => section.key)}
                strategy={verticalListSortingStrategy}
              >
                {state.inputSections.map((section, sectionIndex) => (
                  <SortableRow
                    key={section.key}
                    id={section.key}
                    data={{
                      ...sectionDragData,
                      label: `Section ${sectionIndex + 1}`,
                    }}
                    label={`Reorder section ${sectionIndex + 1}`}
                    isDisabled={isDisabled}
                  >
                    <InputSection
                      section={section}
                      position={sectionIndex + 1}
                      contract={inputContract}
                      usedKeys={usedInputKeys}
                      isLoading={metadataPending}
                      isDisabled={isDisabled}
                      rowIssues={state.rowIssues}
                      duplicateUids={state.duplicateUids}
                      otherToggles={state.otherToggles(sectionIndex)}
                      dialogs={sdk.dialogs}
                      tokenOptions={inputTokens}
                      actions={state.inputSectionActions(sectionIndex)}
                    />
                  </SortableRow>
                ))}
              </SortableContext>
              <Button
                startIcon={<PlusIcon />}
                isDisabled={isDisabled}
                onClick={state.addInputSection}
              >
                Add input section
              </Button>
            </Stack>
          </DndContext>
        </Tabs.Panel>

        <Tabs.Panel
          id="output"
          forceMount
          className={activeTab === 'output' ? undefined : hidden}
        >
          <DndContext
            sensors={sensors}
            collisionDetection={sectionAwareCollision}
            accessibility={{ announcements: calculatorAnnouncements }}
            onDragEnd={onOutputDragEnd}
          >
            <Stack
              flexDirection="column"
              alignItems="stretch"
              spacing="spacingM"
              marginTop="spacingM"
            >
              <OutputTotalEditor
                total={state.outputTotal}
                contract={outputContract}
                isLoading={metadataPending}
                isDisabled={isDisabled}
                issues={state.rowIssues.get(state.outputTotal.uid)}
                onChange={state.outputTotalActions.update}
              />

              <SortableContext
                items={state.outputSections.map((section) => section.key)}
                strategy={verticalListSortingStrategy}
              >
                {state.outputSections.map((section, sectionIndex) => (
                  <SortableRow
                    key={section.key}
                    id={section.key}
                    data={{
                      ...sectionDragData,
                      label: `Output section ${sectionIndex + 1}`,
                    }}
                    label={`Reorder output section ${sectionIndex + 1}`}
                    isDisabled={isDisabled}
                  >
                    <OutputSection
                      section={section}
                      position={sectionIndex + 1}
                      contract={outputContract}
                      isLoading={metadataPending}
                      isDisabled={isDisabled}
                      rowIssues={state.rowIssues}
                      dialogs={sdk.dialogs}
                      tokenOptions={allTokens}
                      actions={state.outputSectionActions(sectionIndex)}
                    />
                  </SortableRow>
                ))}
              </SortableContext>
              <Button
                startIcon={<PlusIcon />}
                isDisabled={isDisabled}
                onClick={state.addOutputSection}
              >
                Add output section
              </Button>
            </Stack>
          </DndContext>
        </Tabs.Panel>
      </Tabs>
    </Stack>
  )
}
