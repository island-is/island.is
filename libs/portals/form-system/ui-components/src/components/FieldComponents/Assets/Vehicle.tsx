import {
  FormSystemField,
  FormSystemLanguageType,
  FormSystemListItem,
  FormSystemPopulationOption,
} from '@island.is/api/schema'
import {
  Box,
  GridColumn,
  GridRow,
  Input,
  LoadingDots,
  Select,
  SkeletonLoader,
  Stack,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import {
  Dispatch,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Controller, useFormContext } from 'react-hook-form'
import { useApolloClient } from '@apollo/client'

import { getValue } from '../../../lib/getValue'
import { m } from '../../../lib/messages'
import { Action, ApplicationState } from '../../../lib'
import {
  removeTypename,
  GET_VEHICLES_LIST_V3,
  GET_PUBLIC_VEHICLE_SEARCH,
} from '@island.is/form-system/graphql'

interface Props {
  item: FormSystemField
  dispatch?: Dispatch<Action>
  valueIndex?: number
  state?: ApplicationState
  isPreview?: boolean
  populatedOptions?: FormSystemPopulationOption[]
}

type SelectItem = {
  label: string
  value: {
    label: { is?: string | null; en?: string | null } | null
    value: string | null
  }
}

type Color = {
  code: string
  name: string
}

type VehiclesListV3Query = {
  vehiclesListV3?: {
    totalPages: number
    vehicleList?: Array<{
      vehicleId: string
      make?: string | null
      color?: Color | null
      registration?: { number: string } | null
    }> | null
  } | null
}

type VehiclesListV3Vars = {
  input: {
    page: number
    pageSize: number
    includeNextMainInspectionDate: boolean
  }
}

type PublicVehicleSearchQuery = {
  publicVehicleSearch?: {
    permno?: string | null
    regno?: string | null
    vin?: string | null
    make?: string | null
    vehicleCommercialName?: string | null
    color?: string | null
    vehicleStatus?: string | null
  } | null
}

type PublicVehicleSearchVars = {
  input: {
    search: string
  }
}

const VEHICLES_PAGE_SIZE = 100

const vehicleLabel = (
  registrationNumber: string,
  model?: string | null,
  color?: string | null,
) =>
  model
    ? `${registrationNumber} - ${model}${color ? ` (${color})` : ''}`
    : registrationNumber

export const Vehicle = ({
  item,
  dispatch,
  valueIndex = 0,
  isPreview = false,
  populatedOptions,
}: Props) => {
  const { lang, formatMessage } = useLocale()
  const { control, trigger, setValue, setError, clearErrors } = useFormContext()
  const client = useApolloClient()

  const registrationNumberField = `${item.id}.${valueIndex}_registrationNumber`
  const modelField = `${item.id}.${valueIndex}_model`
  const colorField = `${item.id}.${valueIndex}_color`

  const shouldFetch = item.fieldSettings?.isDropdown ?? false
  const cached = (item.list?.length ?? 0) > 0
  const savedValue = item.values?.[valueIndex]?.json
  const storedRegistration = savedValue?.registrationNumber ?? ''
  const storedModel = savedValue?.model ?? ''
  const storedColor = savedValue?.color?.[lang] ?? ''
  const isPopulated = Boolean(item.values?.[valueIndex]?.displayMetadata)
  const providedOptions = useMemo(
    () =>
      populatedOptions?.flatMap(({ json, displayMetadata }) => {
        if (!json?.registrationNumber) return []
        return [
          {
            label:
              displayMetadata?.label?.[lang] ||
              vehicleLabel(
                json.registrationNumber,
                json.model,
                json.color?.[lang],
              ),
            value: {
              label: displayMetadata?.label ?? null,
              value: json.registrationNumber,
            },
            vehicle: json,
          },
        ]
      }),
    [populatedOptions, lang],
  )
  const populatedOption = useMemo((): SelectItem | undefined => {
    if ((!isPopulated && !providedOptions) || !storedRegistration) {
      return undefined
    }
    const label = vehicleLabel(storedRegistration, storedModel, storedColor)
    return {
      label,
      value: { label: { is: label, en: label }, value: storedRegistration },
    }
  }, [
    isPopulated,
    providedOptions,
    storedRegistration,
    storedModel,
    storedColor,
  ])

  const toLanguage = (value: string): FormSystemLanguageType => ({
    is: value,
    en: value,
  })

  const dispatchAssetValue = (
    registrationNumber: string,
    model: string,
    color: FormSystemLanguageType,
  ) => {
    dispatch?.({
      type: 'SET_ASSET_VALUE',
      payload: {
        id: item.id,
        valueIndex,
        registrationNumber,
        model,
        color,
      },
    })
  }

  const parseModelAndColorFromLabel = (label: string) => {
    const separator = ' - '
    const separatorIndex = label.indexOf(separator)

    if (separatorIndex < 0) {
      return { model: '', color: '' }
    }

    let modelPart = label.slice(separatorIndex + separator.length).trim()
    let color = ''

    const colorMatch = modelPart.match(/\(([^()]*)\)\s*$/)
    if (colorMatch) {
      color = colorMatch[1].trim()
      modelPart = modelPart.slice(0, colorMatch.index).trim()
    }

    return {
      model: modelPart,
      color,
    }
  }

  const [vehicleList, setVehicleList] = useState<(FormSystemListItem | null)[]>(
    item.list ?? [],
  )
  const [selectedOption, setSelectedOption] = useState<SelectItem | undefined>(
    providedOptions?.find(
      (option) => option.value.value === storedRegistration,
    ) ?? populatedOption,
  )
  const [isLoading, setIsLoading] = useState(
    shouldFetch && !providedOptions && !cached && !isPreview,
  )
  const [vehiclesFetchHasError, setVehiclesFetchHasError] = useState(false)

  const [searchLoading, setSearchLoading] = useState(false)
  const vehicleRequestId = useRef(0)
  const isEditingRegistration = useRef(false)
  // const [searchResult, setSearchResult] = useState<
  //   PublicVehicleSearchQuery['publicVehicleSearch'] | null
  // >(null)

  const buildListItem = (vehicle: {
    vehicleId: string
    make?: string | null
    registration?: { number: string } | null
    color?: Color | null
  }): FormSystemListItem => {
    const registrationNumber = vehicle.registration?.number ?? vehicle.vehicleId
    const labelText = vehicle.make
      ? registrationNumber +
        ' - ' +
        vehicle.make +
        (vehicle.color ? ' (' + vehicle.color.name + ')' : '')
      : registrationNumber

    return {
      id: vehicle.vehicleId,
      label: {
        is: labelText,
        en: labelText,
      },
      value: registrationNumber,
      isSelected: false,
    }
  }

  const fetchAllVehicles = async (
    signal: AbortSignal,
  ): Promise<(FormSystemListItem | null)[]> => {
    let page = 1
    let totalPages = 1
    const allItems: FormSystemListItem[] = []
    const seen = new Set<string>()

    while (page <= totalPages) {
      signal.throwIfAborted()
      const result = await client.query<
        VehiclesListV3Query,
        VehiclesListV3Vars
      >({
        query: GET_VEHICLES_LIST_V3,
        variables: {
          input: {
            page,
            pageSize: VEHICLES_PAGE_SIZE,
            includeNextMainInspectionDate: false,
          },
        },
        fetchPolicy: 'network-only',
        context: { fetchOptions: { signal } },
      })
      signal.throwIfAborted()

      const pageData = result.data?.vehiclesListV3
      if (!pageData) {
        break
      }

      totalPages = pageData.totalPages ?? totalPages

      const pageItems = pageData.vehicleList ?? []
      for (const vehicle of pageItems) {
        if (!vehicle || seen.has(vehicle.vehicleId)) {
          continue
        }

        seen.add(vehicle.vehicleId)
        allItems.push(buildListItem(vehicle))
      }

      page += 1
    }

    return allItems
  }

  const searchPublicVehicle = async (search: string) => {
    if (isPreview) return

    const normalized = search.trim().toUpperCase()
    if (isPopulated && normalized === storedRegistration.trim().toUpperCase()) {
      return
    }
    const requestId = ++vehicleRequestId.current

    if (!normalized) {
      // setSearchResult(null)
      setValue(registrationNumberField, '')
      setValue(modelField, '')
      setValue(colorField, '')
      clearErrors(registrationNumberField)
      clearErrors(modelField)
      clearErrors(colorField)
      return
    }

    setSearchLoading(true)
    // setSearchResult(null)

    try {
      const result = await client.query<
        PublicVehicleSearchQuery,
        PublicVehicleSearchVars
      >({
        query: GET_PUBLIC_VEHICLE_SEARCH,
        variables: {
          input: { search: normalized },
        },
        fetchPolicy: 'network-only',
      })
      if (requestId !== vehicleRequestId.current) return

      const vehicleData = result.data?.publicVehicleSearch

      if (vehicleData) {
        const registrationNumber = vehicleData.permno ?? vehicleData.regno ?? ''
        const model = `${vehicleData.make ?? ''} ${
          vehicleData.vehicleCommercialName ?? ''
        }`.trim()
        const color = vehicleData.color ?? ''

        setValue(registrationNumberField, registrationNumber)
        setValue(modelField, model)
        setValue(colorField, color)

        dispatchAssetValue(registrationNumber, model, toLanguage(color))

        clearErrors(registrationNumberField)
        clearErrors(modelField)
        clearErrors(colorField)
      } else {
        setValue(modelField, '')
        setValue(colorField, '')
        setError(registrationNumberField, {
          type: 'validate',
          message: formatMessage(m.vehicleNotFoundError),
        })
        setError(modelField, {
          type: 'validate',
          message: '',
        })
        setError(colorField, {
          type: 'validate',
          message: '',
        })
      }
    } catch (error) {
      if (requestId !== vehicleRequestId.current) return
      console.error('[FormSystemVehicle] Failed to fetch publicVehicleSearch', {
        fieldId: item.id,
        registrationNumber: normalized,
        error,
      })
      setValue(modelField, '')
      setValue(colorField, '')
      setError(registrationNumberField, {
        type: 'validate',
        message: formatMessage(m.vehicleNotFoundError),
      })
      setError(modelField, {
        type: 'validate',
        message: '',
      })
      setError(colorField, {
        type: 'validate',
        message: '',
      })
    } finally {
      if (requestId === vehicleRequestId.current) setSearchLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()

    if (isPreview || !shouldFetch || providedOptions) {
      setIsLoading(false)
      if (providedOptions) setVehiclesFetchHasError(false)
      return
    }

    if (cached) {
      const list = item.list ?? []
      setVehicleList(list)
      setIsLoading(false)
      setVehiclesFetchHasError(false)
      return
    }

    setIsLoading(true)
    setVehiclesFetchHasError(false)
    ;(async () => {
      try {
        const list = await fetchAllVehicles(controller.signal)

        if (cancelled) {
          return
        }

        setVehicleList(list)

        dispatch?.({
          type: 'SET_FIELD_LIST',
          payload: {
            id: item.id,
            list: removeTypename(list),
            placeholder: null,
          },
        })
      } catch (error) {
        if (!cancelled) {
          console.error('[FormSystemVehicle] Failed to fetch vehiclesListV3', {
            fieldId: item.id,
            error,
          })
          setVehicleList([])
          setVehiclesFetchHasError(true)
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [isPreview, shouldFetch, providedOptions, cached, item.id])

  const mapToSelectItems = useCallback(
    (items: (FormSystemListItem | null)[]): SelectItem[] =>
      items
        .filter((listItem): listItem is FormSystemListItem => listItem !== null)
        .map((listItem) => ({
          label: listItem.label?.[lang] ?? '',
          value: {
            label: listItem.label ?? null,
            value: listItem.value ?? null,
          },
        })),
    [lang],
  )

  useEffect(() => {
    if (!shouldFetch || isLoading || vehiclesFetchHasError) {
      return
    }

    if (!storedRegistration) {
      return
    }

    const options = providedOptions ?? mapToSelectItems(vehicleList)
    const initial =
      options.find((opt) => opt.value.value === storedRegistration) ??
      populatedOption

    if (initial) {
      setSelectedOption(initial)
      setValue(registrationNumberField, initial.label, { shouldValidate: true })
    }
  }, [
    shouldFetch,
    isLoading,
    vehiclesFetchHasError,
    storedRegistration,
    providedOptions,
    populatedOption,
    vehicleList,
    registrationNumberField,
    setValue,
    mapToSelectItems,
  ])

  useEffect(() => {
    if (!isPopulated && !shouldFetch) return
    vehicleRequestId.current += 1
    setSearchLoading(false)
    if (!shouldFetch && !isEditingRegistration.current) {
      setValue(registrationNumberField, storedRegistration, {
        shouldValidate: true,
      })
    }
    setValue(modelField, storedModel, { shouldValidate: true })
    setValue(colorField, storedColor, { shouldValidate: true })
  }, [
    isPopulated,
    shouldFetch,
    storedRegistration,
    storedModel,
    storedColor,
    registrationNumberField,
    modelField,
    colorField,
    setValue,
  ])

  useEffect(
    () => () => {
      vehicleRequestId.current += 1
    },
    [],
  )

  useEffect(() => {
    if (!shouldFetch) return
    if (isLoading) return
    if (vehiclesFetchHasError) {
      trigger(registrationNumberField)
      trigger(modelField)
      trigger(colorField)
    }
  }, [
    shouldFetch,
    isLoading,
    vehiclesFetchHasError,
    trigger,
    registrationNumberField,
    modelField,
    colorField,
  ])

  const selectOptions = useMemo(() => {
    const options = mapToSelectItems(vehicleList)
    return populatedOption &&
      !options.some(
        (option) => option.value.value === populatedOption.value.value,
      )
      ? [populatedOption, ...options]
      : options
  }, [vehicleList, mapToSelectItems, populatedOption])

  const registrationNumberInput = shouldFetch ? (
    <Controller
      key={item.id + '-' + valueIndex}
      name={registrationNumberField}
      control={control}
      defaultValue={selectedOption?.label ?? ''}
      rules={{
        required: {
          value: item?.isRequired ?? false,
          message: formatMessage(m.required),
        },
        validate: () => {
          if (shouldFetch && vehiclesFetchHasError) {
            return formatMessage(m.listFetchFailed)
          }
          return true
        },
      }}
      render={({ field, fieldState }) =>
        isLoading ? (
          <Box>
            <SkeletonLoader height={48} display="block" borderRadius="large" />
            <Box marginLeft={1}>
              <LoadingDots />
            </Box>
          </Box>
        ) : (
          <Select
            name="list"
            label={item.name?.[lang] ?? ''}
            options={providedOptions ?? selectOptions}
            required={item.isRequired ?? false}
            placeholder={formatMessage(m.select)}
            backgroundColor="blue"
            isClearable={item.isRequired ? false : true}
            onChange={(option) => {
              vehicleRequestId.current += 1
              setSearchLoading(false)
              const selectedLabel = option?.label ?? ''
              const registrationNumber = option?.value?.value ?? ''
              const { model, color } =
                parseModelAndColorFromLabel(selectedLabel)

              field.onChange(selectedLabel)
              trigger(field.name)
              setSelectedOption(option ?? undefined)

              if (providedOptions) {
                const vehicle = providedOptions.find(
                  (entry) => entry.value.value === registrationNumber,
                )?.vehicle
                const model = vehicle?.model ?? ''
                const color = vehicle?.color ?? toLanguage('')
                setValue(modelField, model, { shouldValidate: true })
                setValue(colorField, color[lang] ?? '', {
                  shouldValidate: true,
                })
                dispatchAssetValue(registrationNumber, model, color)
                return
              }

              setValue(modelField, model, { shouldValidate: true })
              setValue(colorField, color, { shouldValidate: true })
              dispatchAssetValue(registrationNumber, model, {
                is: color,
                en: color,
              })
            }}
            value={selectedOption}
            hasError={Boolean(fieldState.error)}
            errorMessage={fieldState.error?.message}
          />
        )
      }
    />
  ) : (
    <Controller
      key={`${item.id}-${valueIndex}_registrationNumber`}
      name={registrationNumberField}
      control={control}
      defaultValue={getValue(item, 'registrationNumber', valueIndex) ?? ''}
      rules={{
        required: {
          value: item?.isRequired ?? false,
          message: formatMessage(m.required),
        },
      }}
      render={({ field, fieldState }) => (
        <GridRow>
          <GridColumn span={['1/1', '1/1', '6/10']}>
            <Input
              label={item.name?.[lang] ?? ''}
              name="vehicleSearch"
              value={field.value}
              backgroundColor="blue"
              onChange={(e) => {
                vehicleRequestId.current += 1
                isEditingRegistration.current = true
                setSearchLoading(false)
                const upper = e.target.value.toUpperCase()
                field.onChange(upper)

                // Clear derived fields immediately when registration changes
                setValue(modelField, '')
                setValue(colorField, '')
                clearErrors(registrationNumberField)
                clearErrors(modelField)
                clearErrors(colorField)

                // Keep application state from showing stale model/color
                dispatchAssetValue('', '', toLanguage(''))
              }}
              onBlur={() => {
                isEditingRegistration.current = false
                searchPublicVehicle(field.value)
              }}
              placeholder={formatMessage(m.vehiclePlaceholder)}
              required={item.isRequired ?? false}
              hasError={Boolean(fieldState.error)}
              errorMessage={fieldState.error?.message}
            />
          </GridColumn>
        </GridRow>
      )}
    />
  )

  return (
    <Stack space={[1, 1, 2]}>
      {registrationNumberInput}
      {searchLoading && <LoadingDots />}

      <GridRow rowGap={1}>
        <GridColumn span={['1/1', '1/1', '1/1', '7/10']}>
          <Controller
            key={`${item.id}-${valueIndex}_model`}
            name={modelField}
            control={control}
            defaultValue={getValue(item, 'model', valueIndex) ?? ''}
            rules={{
              required: {
                value: !shouldFetch && (item?.isRequired ?? false),
                message: formatMessage(m.required),
              },
            }}
            render={({ field, fieldState }) => (
              <Input
                label={formatMessage(m.model)}
                name="vehicleModel"
                value={field.value}
                required={!shouldFetch && (item?.isRequired ?? false)}
                readOnly
                backgroundColor="blue"
                loading={searchLoading}
                hasError={Boolean(fieldState.error)}
                errorMessage={fieldState.error?.message}
              />
            )}
          />
        </GridColumn>

        <GridColumn span={['1/1', '1/1', '1/1', '3/10']}>
          <Controller
            key={`${item.id}-${valueIndex}_color`}
            name={colorField}
            control={control}
            defaultValue={getValue(item, 'color', valueIndex)?.[lang] ?? ''}
            rules={{
              required: {
                value: !shouldFetch && (item?.isRequired ?? false),
                message: formatMessage(m.required),
              },
            }}
            render={({ field, fieldState }) => (
              <Input
                label={formatMessage(m.color)}
                name="vehicleColor"
                value={field.value}
                required={!shouldFetch && (item?.isRequired ?? false)}
                readOnly
                backgroundColor="blue"
                loading={searchLoading}
                hasError={Boolean(fieldState.error)}
                errorMessage={fieldState.error?.message}
              />
            )}
          />
        </GridColumn>
      </GridRow>
    </Stack>
  )
}
