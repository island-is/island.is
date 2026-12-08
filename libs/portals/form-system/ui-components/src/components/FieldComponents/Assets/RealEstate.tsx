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
import { Action } from '../../../lib'
import {
  removeTypename,
  GET_REAL_ESTATE_PROPERTIES,
  GET_REAL_ESTATE_PROPERTY,
} from '@island.is/form-system/graphql'

interface Props {
  item: FormSystemField
  dispatch?: Dispatch<Action>
  valueIndex?: number
  populatedOptions?: FormSystemPopulationOption[]
  isPreview?: boolean
}

type SelectItem = {
  label: string
  value: {
    label: { is?: string | null; en?: string | null } | null
    value: string | null
  }
}

type PropertyLocation = {
  locationNumber?: number | null
  postNumber?: number | null
  municipality?: string | null
  propertyNumber?: number | null
  display?: string | null
  displayShort?: string | null
}

type SimpleProperty = {
  propertyNumber?: string | null
  defaultAddress?: PropertyLocation | null
}

type RealEstatePropertiesQuery = {
  assetsOverview?: {
    properties?: SimpleProperty[] | null
    paging?: {
      hasNextPage?: boolean | null
    } | null
  } | null
}

type RealEstatePropertiesVars = {
  input: {
    cursor?: string | null
  }
}

type RealEstatePropertyQuery = {
  assetsDetail?: {
    propertyNumber?: string | null
    defaultAddress?: PropertyLocation | null
  } | null
}

type RealEstatePropertyVars = {
  input: {
    assetId: string
  }
}

const PROPERTY_NUMBER_REGEX = /^F?\d{7}$/i

const normalizePropertyNumber = (propertyNumber: string) =>
  propertyNumber.trim().replace(/^F/i, '')

const sanitizePropertyNumberInput = (propertyNumber: string) => {
  const sanitized = propertyNumber
    .replace(/[^\dF]/gi, '')
    .replace(/(?!^)F/gi, '')

  return sanitized.slice(0, /^F/i.test(sanitized) ? 8 : 7)
}

export const RealEstate = ({
  item,
  dispatch,
  valueIndex = 0,
  isPreview = false,
  populatedOptions,
}: Props) => {
  const { lang, formatMessage } = useLocale()
  const { control, trigger, setValue, setError, clearErrors } = useFormContext()
  const client = useApolloClient()

  const propertyNumberField = `${item.id}.${valueIndex}_propertyNumber`
  const addressField = `${item.id}.${valueIndex}_address`
  const postalCodeField = `${item.id}.${valueIndex}_postalCode`
  const municipalityField = `${item.id}.${valueIndex}_municipality`

  const shouldFetch = item.fieldSettings?.isDropdown ?? false
  const cached = (item.list?.length ?? 0) > 0
  const isPopulated = Boolean(item.values?.[valueIndex]?.displayMetadata)
  const storedPropertyNumber = getValue(item, 'propertyNumber', valueIndex)
  const storedAddress = getValue(item, 'address', valueIndex)
  const hasProvidedOptions = populatedOptions !== undefined
  const providedOptions = useMemo(
    () =>
      populatedOptions?.flatMap(({ json, displayMetadata }) => {
        if (!json?.propertyNumber) return []
        const label =
          displayMetadata?.label?.[lang] ||
          [json.propertyNumber, json.address].filter(Boolean).join(' - ')
        return [
          {
            label,
            value: {
              label: displayMetadata?.label ?? null,
              value: json.propertyNumber,
            },
            property: json,
          },
        ]
      }),
    [populatedOptions, lang],
  )
  const populatedOption = useMemo((): SelectItem | undefined => {
    if ((!isPopulated && !hasProvidedOptions) || !storedPropertyNumber) {
      return undefined
    }

    const label = storedAddress
      ? `${storedPropertyNumber} - ${storedAddress}`
      : storedPropertyNumber
    return {
      label,
      value: {
        label: { is: label, en: label },
        value: storedPropertyNumber,
      },
    }
  }, [hasProvidedOptions, isPopulated, storedPropertyNumber, storedAddress])

  const toLanguage = (value: string): FormSystemLanguageType => ({
    is: value,
    en: value,
  })

  const dispatchAssetValue = (
    propertyNumber: string,
    address: string,
    postalCode: string,
    municipality: string,
  ) => {
    dispatch?.({
      type: 'SET_ASSET_VALUE',
      payload: {
        id: item.id,
        valueIndex,
        propertyNumber,
        address,
        postalCode,
        municipality,
      },
    })
  }

  const getAddressParts = (address?: PropertyLocation | null) => ({
    address: address?.display ?? address?.displayShort ?? '',
    postalCode: address?.postNumber?.toString() ?? '',
    municipality: address?.municipality ?? '',
  })

  const [propertyList, setPropertyList] = useState<
    (FormSystemListItem | null)[]
  >(item.list ?? [])
  const [selectedOption, setSelectedOption] = useState<SelectItem | undefined>(
    providedOptions?.find(
      (option) => option.value.value === storedPropertyNumber,
    ) ?? populatedOption,
  )
  const [isLoading, setIsLoading] = useState(
    shouldFetch && !providedOptions && !cached && !isPreview,
  )
  const [propertiesFetchHasError, setPropertiesFetchHasError] = useState(false)
  const [searchLoading, setSearchLoading] = useState(false)
  const [isPropertySearchFocused, setIsPropertySearchFocused] = useState(false)
  const propertyRequestId = useRef(0)

  const buildListItem = (property: SimpleProperty): FormSystemListItem => {
    const propertyNumber = property.propertyNumber ?? ''
    const { address } = getAddressParts(property.defaultAddress)

    const labelText = address
      ? `${propertyNumber} - ${address}`
      : propertyNumber

    return {
      id: propertyNumber,
      label: {
        is: labelText,
        en: labelText,
      },
      value: propertyNumber,
      isSelected: false,
    }
  }

  const fetchAllProperties = async (
    signal: AbortSignal,
  ): Promise<(FormSystemListItem | null)[]> => {
    let cursor = 1
    let hasNextPage = true
    const allItems: FormSystemListItem[] = []
    const seen = new Set<string>()

    while (hasNextPage) {
      signal.throwIfAborted()
      const cursorValue = cursor.toString()

      const result = await client.query<
        RealEstatePropertiesQuery,
        RealEstatePropertiesVars
      >({
        query: GET_REAL_ESTATE_PROPERTIES,
        variables: {
          input: {
            cursor: cursorValue,
          },
        },
        fetchPolicy: 'network-only',
        context: {
          queryDeduplication: false,
          fetchOptions: { signal },
        },
      })
      signal.throwIfAborted()

      const pageData = result.data?.assetsOverview
      if (!pageData) {
        console.warn('[FormSystemRealEstate] assetsOverview returned no data', {
          fieldId: item.id,
          valueIndex,
          cursor: cursorValue,
        })
        break
      }

      const pageItems = pageData.properties ?? []

      for (const property of pageItems) {
        if (!property?.propertyNumber || seen.has(property.propertyNumber)) {
          continue
        }

        seen.add(property.propertyNumber)
        allItems.push(buildListItem(property))
      }

      hasNextPage = pageData.paging?.hasNextPage ?? false
      cursor += 1
    }

    return allItems
  }

  const fetchProperty = async (propertyNumber: string) => {
    if (isPreview) return

    const requestId = ++propertyRequestId.current
    const trimmed = propertyNumber.trim()
    const normalized = normalizePropertyNumber(trimmed)

    if (!trimmed) {
      setSearchLoading(false)
      setValue(propertyNumberField, '')
      setValue(addressField, '')
      setValue(postalCodeField, '')
      setValue(municipalityField, '')
      clearErrors(propertyNumberField)
      clearErrors(addressField)
      clearErrors(postalCodeField)
      clearErrors(municipalityField)
      return
    }

    if (!PROPERTY_NUMBER_REGEX.test(trimmed)) {
      setSearchLoading(false)
      setError(propertyNumberField, {
        type: 'validate',
        message: formatMessage(m.invalidPropertyNumber),
      })
      return
    }

    setSearchLoading(true)

    try {
      const result = await client.query<
        RealEstatePropertyQuery,
        RealEstatePropertyVars
      >({
        query: GET_REAL_ESTATE_PROPERTY,
        variables: {
          input: {
            assetId: normalized,
          },
        },
        fetchPolicy: 'network-only',
      })

      if (requestId !== propertyRequestId.current) {
        return
      }

      const propertyData = result.data?.assetsDetail

      if (propertyData?.propertyNumber) {
        const propertyNumber = propertyData.propertyNumber
        const { address, postalCode, municipality } = getAddressParts(
          propertyData.defaultAddress,
        )

        if (!shouldFetch) {
          setValue(propertyNumberField, propertyNumber)
        }
        setValue(addressField, address)
        setValue(postalCodeField, postalCode)
        setValue(municipalityField, municipality)

        dispatchAssetValue(propertyNumber, address, postalCode, municipality)

        clearErrors(propertyNumberField)
        clearErrors(addressField)
        clearErrors(postalCodeField)
        clearErrors(municipalityField)
      } else {
        console.warn(
          '[FormSystemRealEstate] assetsDetail returned no property',
          {
            fieldId: item.id,
            valueIndex,
            assetId: normalized,
          },
        )

        setValue(addressField, '')
        setValue(postalCodeField, '')
        setValue(municipalityField, '')
        setError(propertyNumberField, {
          type: 'validate',
          message: formatMessage(m.propertySearchFailed),
        })
        setError(addressField, {
          type: 'validate',
          message: '',
        })
        setError(postalCodeField, {
          type: 'validate',
          message: '',
        })
        setError(municipalityField, {
          type: 'validate',
          message: '',
        })
      }
    } catch (error) {
      if (requestId !== propertyRequestId.current) {
        return
      }

      console.error('[FormSystemRealEstate] Failed to fetch assetsDetail', {
        fieldId: item.id,
        valueIndex,
        assetId: normalized,
        error,
      })

      setValue(addressField, '')
      setValue(postalCodeField, '')
      setValue(municipalityField, '')
      setError(propertyNumberField, {
        type: 'validate',
        message: formatMessage(m.propertySearchFailed),
      })
      setError(addressField, {
        type: 'validate',
        message: '',
      })
      setError(postalCodeField, {
        type: 'validate',
        message: '',
      })
      setError(municipalityField, {
        type: 'validate',
        message: '',
      })
    } finally {
      if (requestId === propertyRequestId.current) {
        setSearchLoading(false)
      }
    }
  }

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()

    if (isPreview || !shouldFetch || providedOptions) {
      setIsLoading(false)
      if (providedOptions) setPropertiesFetchHasError(false)
      return
    }

    if (cached) {
      const list = item.list ?? []
      setPropertyList(list)
      setIsLoading(false)
      setPropertiesFetchHasError(false)
      return
    }

    setIsLoading(true)
    setPropertiesFetchHasError(false)
    ;(async () => {
      try {
        const list = await fetchAllProperties(controller.signal)

        if (cancelled) {
          return
        }

        setPropertyList(list)

        dispatch?.({
          type: 'SET_FIELD_LIST',
          payload: {
            id: item.id,
            list: removeTypename(list),
            placeholder: null,
          },
        })
      } catch (error) {
        if (cancelled) return
        console.error('[FormSystemRealEstate] Failed to fetch assetsOverview', {
          fieldId: item.id,
          valueIndex,
          error,
        })

        if (!cancelled) {
          setPropertyList([])
          setPropertiesFetchHasError(true)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providedOptions])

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
    if (!shouldFetch || isLoading || propertiesFetchHasError) return

    if (!storedPropertyNumber) {
      return
    }

    const options = providedOptions ?? mapToSelectItems(propertyList)
    const initial =
      options.find((opt) => opt.value.value === storedPropertyNumber) ??
      populatedOption

    if (initial) {
      setSelectedOption(initial)
      setValue(propertyNumberField, initial.label, { shouldValidate: true })
    }
  }, [
    shouldFetch,
    providedOptions,
    isLoading,
    propertiesFetchHasError,
    storedPropertyNumber,
    populatedOption,
    propertyList,
    propertyNumberField,
    setValue,
    mapToSelectItems,
  ])

  useEffect(() => {
    if (!shouldFetch) return
    if (isLoading) return
    if (propertiesFetchHasError) {
      trigger(propertyNumberField)
      trigger(addressField)
      trigger(postalCodeField)
      trigger(municipalityField)
    }
  }, [
    shouldFetch,
    isLoading,
    propertiesFetchHasError,
    trigger,
    propertyNumberField,
    addressField,
    postalCodeField,
    municipalityField,
  ])

  const selectOptions = useMemo(() => {
    const options = mapToSelectItems(propertyList)
    if (
      populatedOption &&
      !options.some(
        (option) => option.value.value === populatedOption.value.value,
      )
    ) {
      return [populatedOption, ...options]
    }
    return options
  }, [propertyList, mapToSelectItems, populatedOption])

  const propertyNumberInput = shouldFetch ? (
    <Controller
      key={item.id + '-' + valueIndex}
      name={propertyNumberField}
      control={control}
      defaultValue={selectedOption?.label ?? ''}
      rules={{
        required: {
          value: item?.isRequired ?? false,
          message: formatMessage(m.required),
        },
        validate: () => {
          if (
            propertiesFetchHasError &&
            (!populatedOption ||
              selectedOption?.value.value !== populatedOption.value.value)
          ) {
            return formatMessage(m.listFetchFailed)
          }
          return true
        },
      }}
      render={({ field, fieldState }) =>
        isLoading && !selectedOption ? (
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
              const selectedLabel = option?.label ?? ''
              const propertyNumber = option?.value?.value ?? ''

              field.onChange(selectedLabel)
              trigger(field.name)
              setSelectedOption(option ?? undefined)

              if (providedOptions) {
                propertyRequestId.current += 1
                setSearchLoading(false)
                const property = providedOptions.find(
                  (entry) => entry.value.value === propertyNumber,
                )?.property
                const address = property?.address ?? ''
                const postalCode = property?.postalCode ?? ''
                const municipality = property?.municipality ?? ''
                setValue(addressField, address, { shouldValidate: true })
                setValue(postalCodeField, postalCode, { shouldValidate: true })
                setValue(municipalityField, municipality, {
                  shouldValidate: true,
                })
                dispatchAssetValue(
                  propertyNumber,
                  address,
                  postalCode,
                  municipality,
                )
                return
              }

              setValue(addressField, '')
              setValue(postalCodeField, '')
              setValue(municipalityField, '')
              dispatchAssetValue(propertyNumber, '', '', '')
              fetchProperty(propertyNumber)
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
      key={`${item.id}-${valueIndex}_propertyNumber`}
      name={propertyNumberField}
      control={control}
      defaultValue={getValue(item, 'propertyNumber', valueIndex) ?? ''}
      rules={{
        required: {
          value: item?.isRequired ?? false,
          message: formatMessage(m.required),
        },
        validate: (value) => {
          if (!value || PROPERTY_NUMBER_REGEX.test(value)) {
            return true
          }

          return searchLoading || isPropertySearchFocused
            ? true
            : formatMessage(m.invalidPropertyNumber)
        },
      }}
      render={({ field, fieldState }) => (
        <GridRow>
          <GridColumn span={['1/1', '1/1', '6/10']}>
            <Input
              label={item.name?.[lang] ?? ''}
              name="propertySearch"
              value={field.value}
              backgroundColor="blue"
              onChange={(e) => {
                const value = sanitizePropertyNumberInput(e.target.value)
                propertyRequestId.current += 1
                setSearchLoading(false)
                field.onChange(value)

                setValue(addressField, '')
                setValue(postalCodeField, '')
                setValue(municipalityField, '')
                clearErrors(propertyNumberField)
                clearErrors(addressField)
                clearErrors(postalCodeField)
                clearErrors(municipalityField)

                dispatchAssetValue('', '', '', '')
              }}
              onFocus={() => {
                setIsPropertySearchFocused(true)
              }}
              onBlur={() => {
                setIsPropertySearchFocused(false)
                field.onBlur()
                if (
                  populatedOption &&
                  storedAddress &&
                  field.value === storedPropertyNumber
                ) {
                  return
                }
                fetchProperty(field.value)
              }}
              placeholder={formatMessage(m.enterPropertyNumber)}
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
      {propertyNumberInput}

      {searchLoading && <LoadingDots />}

      <GridRow rowGap={1}>
        <GridColumn span={['1/1', '1/1', '1/1', '7/10']}>
          <Controller
            key={`${item.id}-${valueIndex}_address`}
            name={addressField}
            control={control}
            defaultValue={getValue(item, 'address', valueIndex) ?? ''}
            rules={{
              required: {
                value: item?.isRequired ?? false,
                message: formatMessage(m.required),
              },
            }}
            render={({ field, fieldState }) => (
              <Input
                label={formatMessage(m.address)}
                name="propertyAddress"
                value={field.value}
                required={item?.isRequired ?? false}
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
            key={`${item.id}-${valueIndex}_postalCode`}
            name={postalCodeField}
            control={control}
            defaultValue={getValue(item, 'postalCode', valueIndex) ?? ''}
            render={({ field, fieldState }) => (
              <Input
                label={formatMessage(m.postalCode)}
                name="propertyPostalCode"
                value={field.value}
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

      <GridRow>
        <GridColumn span={['1/1', '1/1', '1/1', '7/10']}>
          <Controller
            key={`${item.id}-${valueIndex}_municipality`}
            name={municipalityField}
            control={control}
            defaultValue={getValue(item, 'municipality', valueIndex) ?? ''}
            render={({ field, fieldState }) => (
              <Input
                label={formatMessage(m.city)}
                name="propertyMunicipality"
                value={field.value}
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
