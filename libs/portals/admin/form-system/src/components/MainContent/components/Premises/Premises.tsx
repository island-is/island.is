import { canShowServiceSettings } from '../../../../lib/utils/submissionService'
import { FormSystemLanguageType } from '@island.is/api/schema'
import {
  Box,
  Button,
  Checkbox,
  Input,
  Stack,
  Text,
  GridRow as Row,
  GridColumn as Column,
} from '@island.is/island-ui/core'
import { useIntl } from 'react-intl'
import { m } from '@island.is/form-system/ui'
import { useContext, useState } from 'react'
import { ControlContext } from '../../../../context/ControlContext'

type PremisesProps = {
  title: FormSystemLanguageType
  description: FormSystemLanguageType
}

type AdditionalPremises = PremisesProps[]
type PremiseField = keyof PremisesProps
type PremiseLanguage = keyof FormSystemLanguageType

const defaultPremises: PremisesProps = {
  title: {
    is: '',
    en: '',
  },
  description: {
    is: '',
    en: '',
  },
}

export const Premises = ({ onPreview }: { onPreview: () => void }) => {
  const {
    control,
    controlDispatch,
    formUpdate,
    isSwitchingSubmissionService,
    focus,
    setFocus,
    getTranslation,
  } = useContext(ControlContext)
  const { formatMessage } = useIntl()
  const { isReadOnly } = control
  const [premises, setPremises] = useState<AdditionalPremises>(
    (control.form.sectionInfo?.additionalPremises as AdditionalPremises) ?? [],
  )

  const updatePremises = (
    newPremises: AdditionalPremises,
    shouldUpdateForm = false,
  ) => {
    setPremises(newPremises)

    controlDispatch({
      type: 'SET_ADDITIONAL_PREMISES',
      payload: {
        newValue: newPremises,
        update: shouldUpdateForm ? formUpdate : undefined,
      },
    })
  }

  const getUpdatedPremises = (
    index: number,
    field: PremiseField,
    value: string,
    lang: PremiseLanguage,
  ) =>
    premises.map((premise, premiseIndex) =>
      premiseIndex === index
        ? {
            ...premise,
            [field]: {
              ...premise[field],
              [lang]: value,
            },
          }
        : premise,
    )

  const add = () => {
    updatePremises([...premises, defaultPremises], true)
  }

  const remove = (index: number) => {
    const newPremises = premises.filter(
      (_, premiseIndex) => premiseIndex !== index,
    )

    updatePremises(newPremises, true)
  }

  const onChange = (
    index: number,
    field: PremiseField,
    value: string,
    lang: PremiseLanguage,
  ) => {
    updatePremises(getUpdatedPremises(index, field, value, lang))
  }

  const onBlur = (
    index: number,
    field: PremiseField,
    lang: PremiseLanguage,
  ) => {
    const value = premises[index]?.[field]?.[lang] ?? ''

    if (focus !== value) {
      updatePremises(premises, true)
    }

    setFocus('')
  }

  const onEnglishFocus = async (
    index: number,
    field: PremiseField,
    englishValue: string,
    icelandicValue?: string | null,
  ) => {
    if (icelandicValue && !englishValue) {
      const translation = await getTranslation(icelandicValue)
      const translatedValue = translation.translation

      const newPremises = getUpdatedPremises(
        index,
        field,
        translatedValue,
        'en',
      )

      updatePremises(newPremises, true)
      setFocus(translatedValue)

      return
    }

    setFocus(englishValue)
  }

  return (
    <>
      <Box display="flex" flexDirection="column" rowGap={2}>
        <Box display="flex" justifyContent="flexStart">
          <Button variant="ghost" size="small" onClick={onPreview}>
            {formatMessage(m.preview)}
          </Button>
        </Box>
        <Text variant="h3">Gagnaöflun</Text>
      </Box>
      <Box marginTop={2}></Box>
      <Row>
        <Column span="8/10">
          <Text variant="medium">
            Gagnaöflun er fremsti skjárinn í hverri umsókn og þar samþykkir
            umsækjandi að gagna verði aflað rafrænt. Hér er hægt að tilgreina
            þau gögn sem þarf að afla umfram þau hefðbundnu gögn sem aflað er í
            hverri umsókn.
          </Text>
        </Column>
      </Row>
      {canShowServiceSettings(control.form.submissionServiceUrl) && (
        <>
          <Row>
            <Column span="8/10">
              <Box marginTop={2}>
                <Text variant="medium">
                  Hægt er að nýta VALIDATE_ELIGIBILITY virknina fyrir þennan
                  skjá.
                </Text>
              </Box>
            </Column>
          </Row>
          <Row>
            <Column>
              <Box marginTop={1}>
                <Checkbox
                  name="validateEligibility"
                  label={formatMessage(m.screenValidate)}
                  checked={control.form.validateEligibility ?? false}
                  disabled={isReadOnly || isSwitchingSubmissionService}
                  onChange={(e) =>
                    controlDispatch({
                      type: 'TOGGLE_VALIDATE_ELIGIBILITY',
                      payload: {
                        checked: e.target.checked,
                        update: formUpdate,
                      },
                    })
                  }
                />
              </Box>
            </Column>
          </Row>
        </>
      )}
      <Box
        marginTop={4}
        background="blue100"
        padding={2}
        borderRadius="large"
        display="flex"
        alignItems="center"
        justifyContent="flexStart"
        columnGap={2}
      >
        <Box flexShrink={0} alignSelf="center">
          <Button
            variant="primary"
            preTextIcon="add"
            onClick={add}
            disabled={isReadOnly}
          >
            Bæta við
          </Button>
        </Box>
        <Text variant="default" as="h2">
          Tilgreina frekara gagn sem aflað er í umsókn
        </Text>
      </Box>

      {premises.map((premise, index) => (
        <Box padding={2} key={index}>
          <Box
            display="flex"
            justifyContent="flexEnd"
            marginBottom={2}
            width="full"
          >
            <Button
              name={`remove-${index}`}
              variant="ghost"
              colorScheme="destructive"
              onClick={() => remove(index)}
              size="small"
              icon="trash"
              disabled={isReadOnly}
            />
          </Box>

          <Stack space={2}>
            <Input
              name={`title-is-${index}`}
              label="Titill"
              value={premise.title.is ?? ''}
              onChange={(e) => onChange(index, 'title', e.target.value, 'is')}
              onFocus={(e) => setFocus(e.target.value)}
              onBlur={() => onBlur(index, 'title', 'is')}
              backgroundColor="blue"
              disabled={isReadOnly}
            />

            <Input
              name={`title-en-${index}`}
              label="Titill á ensku"
              value={premise.title.en ?? ''}
              onChange={(e) => onChange(index, 'title', e.target.value, 'en')}
              onFocus={(e) =>
                onEnglishFocus(index, 'title', e.target.value, premise.title.is)
              }
              onBlur={() => onBlur(index, 'title', 'en')}
              backgroundColor="blue"
              disabled={isReadOnly}
            />

            <Text variant="small" id={`description-link-help-${index}`}>
              Þú getur sett hlekk í lýsinguna. Skrifaðu texta hlekksins í
              hornklofa og vefslóðina í sviga strax á eftir.
              <br />
              Dæmi: [Lesa meira á Ísland.is](https://island.is)
            </Text>
            <Input
              name={`description-is-${index}`}
              aria-describedby={`description-link-help-${index}`}
              label="Lýsing"
              value={premise.description.is ?? ''}
              onChange={(e) =>
                onChange(index, 'description', e.target.value, 'is')
              }
              onFocus={(e) => setFocus(e.target.value)}
              onBlur={() => onBlur(index, 'description', 'is')}
              backgroundColor="blue"
              disabled={isReadOnly}
            />

            <Input
              name={`description-en-${index}`}
              aria-describedby={`description-link-help-${index}`}
              label="Lýsing á ensku"
              value={premise.description.en ?? ''}
              onChange={(e) =>
                onChange(index, 'description', e.target.value, 'en')
              }
              onFocus={(e) =>
                onEnglishFocus(
                  index,
                  'description',
                  e.target.value,
                  premise.description.is,
                )
              }
              onBlur={() => onBlur(index, 'description', 'en')}
              backgroundColor="blue"
              disabled={isReadOnly}
            />
          </Stack>
        </Box>
      ))}
    </>
  )
}
