import { z } from 'zod'
import {
  FieldTypesEnum,
  isApplicantDependencyParent,
  SectionTypes,
} from '@island.is/form-system/shared'

const language = z
  .object({ is: z.string(), en: z.string().optional() })
  .passthrough()
const node = z
  .object({ id: z.string().uuid(), identifier: z.string() })
  .passthrough()
const listItem = node.extend({
  displayOrder: z.number().int(),
  tooltip: language.nullish(),
  subLabel: language.nullish(),
  isRequired: z.boolean().optional(),
})
const registrationSlot = z
  .object({
    instanceId: z.string(),
    startDate: z.string().datetime({ offset: true }).nullish(),
    endDate: z.string().datetime({ offset: true }).nullish(),
    location: z.string(),
    maxParticipants: z.number().int().positive().nullish(),
    maxParticipantsPerRegistration: z.number().int().positive(),
    allowWaitingList: z.boolean(),
  })
  .passthrough()
  // Mirrors RegistrationSlotsService.update so imports cannot bypass it.
  .refine(
    ({ maxParticipants, maxParticipantsPerRegistration }) =>
      maxParticipants == null ||
      maxParticipantsPerRegistration <= maxParticipants,
  )
const field = node.extend({
  name: language,
  displayOrder: z.number().int(),
  fieldType: z
    .string()
    .refine((value) => Object.values(FieldTypesEnum).includes(value)),
  informationText: language.nullish(),
  tooltip: language.nullish(),
  fieldSettings: z
    .object({
      subLabel: language.nullish(),
      shouldPopulate: z.boolean().nullish(),
      isReadonly: z.boolean().nullish(),
      inputFieldIds: z.array(z.string().uuid()).nullish(),
    })
    .passthrough()
    .nullish(),
  list: z.array(listItem).nullish(),
  registrationSlots: z.array(registrationSlot).nullish(),
})
const screen = node.extend({
  name: language,
  displayOrder: z.number().int(),
  fields: z.array(field),
  inputFieldIds: z.array(z.string().uuid()).optional(),
})
const section = node.extend({
  name: language,
  displayOrder: z.number().int(),
  sectionType: z
    .string()
    .refine((value) => Object.values(SectionTypes).includes(value)),
  screens: z.array(screen),
})

export const formExportSchema = z.object({
  format: z.literal('island.is/form-system'),
  version: z.literal(2),
  form: node.extend({
    name: language,
    slug: z.string().nullish(),
    sections: z.array(section),
    dependencies: z
      .array(
        z.object({
          parentProp: z
            .string()
            .uuid()
            .or(z.string().refine(isApplicantDependencyParent)),
          childProps: z.array(z.string().uuid()),
          isSelected: z.boolean(),
        }),
      )
      .nullish(),
    formCertificationTypes: z
      .array(z.object({ certificationTypeId: z.string() }).passthrough())
      .optional(),
  }),
})
