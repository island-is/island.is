import type { SdfComponentData } from './graphql'

/**
 * The answers that belong to the screen: those of its components, and those its
 * components reset when they change (`clearOnChange`), which can be on another
 * screen.
 */
export const pickScreenAnswers = (
  answers: Record<string, unknown>,
  components: SdfComponentData[],
): Record<string, unknown> => {
  const keys = new Set<string>()
  for (const component of components) {
    if (component.id) keys.add(component.id)
    for (const target of component.clearOnChange ?? []) keys.add(target)
  }

  const picked: Record<string, unknown> = {}
  for (const key of keys) {
    if (key in answers) picked[key] = answers[key]
  }
  return picked
}

/**
 * The answers to send with an action. Only the actions that save answers
 * (`NEXT_PAGE`, `SUBMIT`) get the screen's own: the client also holds answers
 * from screens the user left without saving, and the server would save them
 * or refuse the request for a field the user cannot see. `PREV_PAGE` ignores
 * answers. The other actions save nothing, and what they compute can depend
 * on answers from other screens, so they get all of them.
 */
export const answersForAction = (
  actionType: string,
  answers: Record<string, unknown>,
  components: SdfComponentData[],
): Record<string, unknown> => {
  switch (actionType) {
    case 'NEXT_PAGE':
    case 'SUBMIT':
      return pickScreenAnswers(answers, components)
    case 'PREV_PAGE':
      return {}
    default:
      return answers
  }
}
