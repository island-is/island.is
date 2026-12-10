import type { FormSystemForm, FormSystemScreen } from '@island.is/api/schema'
import {
  AccordionItem,
  Blockquote,
  Stack,
  Text,
} from '@island.is/island-ui/core'
import { useState } from 'react'
import { SettingsAccordion } from './SettingsAccordion'
import {
  getExampleConnectedFields,
  getExampleNotification,
  getExampleScreenFields,
} from './requestExamples'

export const getValidationExamples = (
  screen: FormSystemScreen,
  form: FormSystemForm,
) => ({
  request: {
    notification: {
      command: 'VALIDATE',
      ...getExampleNotification(form),
      fields: [
        ...getExampleScreenFields(screen, form),
        ...getExampleConnectedFields(
          screen.id,
          screen.inputFieldIds ?? [],
          form,
        ),
      ],
    },
  },
  successResponse: {
    screenError: { hasError: false },
  },
  errorResponse: {
    screenError: {
      hasError: true,
      title: { is: 'Yfirferð mistókst', en: 'Validation failed' },
      message: {
        is: 'Vinsamlegast yfirfarðu svörin á skjánum.',
        en: 'Please review the answers on this screen.',
      },
    },
  },
})

export const ValidationExamples = ({
  screen,
  form,
}: {
  screen: FormSystemScreen
  form: FormSystemForm
}) => {
  const [expanded, setExpanded] = useState(false)
  const { request, successResponse, errorResponse } = getValidationExamples(
    screen,
    form,
  )
  return (
    <SettingsAccordion nested singleExpand>
      <AccordionItem
        id={`validation-examples-${screen.id}`}
        label="Dæmi um beiðni og svar"
        expanded={expanded}
        onToggle={setExpanded}
      >
        {expanded && (
          <Stack space={2}>
            <Text variant="small">
              Þetta eru sýnidæmi, ekki raunveruleg gögn. Svör og auðkenni
              umsóknar og einstaklinga eru tilbúin. isTest ræðst af umsókninni.
            </Text>
            <Stack space={1}>
              <Text variant="small">Request body:</Text>
              <Text variant="small">
                VALIDATE er sent við áframhald af skjánum, nema verið sé að
                senda umsóknina. fields inniheldur svör úr reitum á núverandi
                skjá og reitunum á fyrri skjám sem valdir eru með Tengja.
                screenIdentifier í hverjum reit auðkennir skjáinn sem reiturinn
                tilheyrir. Í raunverulegri beiðni eru aðeins send svör úr
                sýnilegum reitum og fjölmengisröðum. Skilaboðareitir (MESSAGE)
                eru ekki sendir.
              </Text>
              <Blockquote>
                <Text variant="small" whiteSpace="preWrap" lineHeight="sm">
                  <code>{JSON.stringify(request, null, 2)}</code>
                </Text>
              </Blockquote>
            </Stack>
            <Stack space={1}>
              <Text variant="small">Response body: Yfirferð tókst</Text>
              <Text variant="small">
                Skilaðu HTTP 200 og screenError.hasError: false þegar svörin
                standast yfirferð. Notandinn getur þá haldið áfram.
              </Text>
              <Blockquote>
                <Text variant="small" whiteSpace="preWrap" lineHeight="sm">
                  <code>{JSON.stringify(successResponse, null, 2)}</code>
                </Text>
              </Blockquote>
            </Stack>
            <Stack space={1}>
              <Text variant="small">Response body: Villa í yfirferð</Text>
              <Text variant="small">
                Skilaðu HTTP 200 og screenError.hasError: true til að birta
                villu á skjánum og stöðva áframhald. title og message innihalda
                fyrirsögn og villuskilaboð á íslensku og ensku. Ef beiðnin
                mistekst birtast almenn villuskilaboð í staðinn.
              </Text>
              <Blockquote>
                <Text variant="small" whiteSpace="preWrap" lineHeight="sm">
                  <code>{JSON.stringify(errorResponse, null, 2)}</code>
                </Text>
              </Blockquote>
            </Stack>
          </Stack>
        )}
      </AccordionItem>
    </SettingsAccordion>
  )
}
