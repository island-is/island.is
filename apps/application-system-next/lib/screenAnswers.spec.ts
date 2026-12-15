import type { SdfComponentData } from './graphql'
import { answersForAction, pickScreenAnswers } from './screenAnswers'

const component = (overrides: Partial<SdfComponentData>) =>
  ({ __typename: 'SdfTextField', ...overrides } as SdfComponentData)

const held = {
  name: 'Anna',
  'applicant.phone': '5551234',
  fromAnotherScreen: 'not valid',
}

describe('pickScreenAnswers', () => {
  it('keeps the answers of the screen components and leaves the rest out', () => {
    const picked = pickScreenAnswers(held, [
      component({ id: 'name' }),
      component({ id: 'applicant.phone' }),
    ])

    expect(picked).toEqual({ name: 'Anna', 'applicant.phone': '5551234' })
  })

  it('skips a component with no answer held and a component with no id', () => {
    const picked = pickScreenAnswers(held, [
      component({ id: 'notAnsweredYet' }),
      component({ id: undefined }),
    ])

    expect(picked).toEqual({})
  })

  it('keeps a falsy answer', () => {
    expect(
      pickScreenAnswers({ count: 0, flag: false }, [
        component({ id: 'count' }),
        component({ id: 'flag' }),
      ]),
    ).toEqual({ count: 0, flag: false })
  })

  it('keeps the answers that a component resets when it changes', () => {
    const picked = pickScreenAnswers(held, [
      component({ id: 'name', clearOnChange: ['fromAnotherScreen'] }),
    ])

    expect(picked).toEqual({ name: 'Anna', fromAnotherScreen: 'not valid' })
  })
})

describe('answersForAction', () => {
  const components = [component({ id: 'name' })]

  it.each(['NEXT_PAGE', 'SUBMIT'])(
    'sends only the screen answers with %s',
    (actionType) => {
      expect(answersForAction(actionType, held, components)).toEqual({
        name: 'Anna',
      })
    },
  )

  it('sends no answers with PREV_PAGE', () => {
    expect(answersForAction('PREV_PAGE', held, components)).toEqual({})
  })

  it.each(['REFETCH', 'VALIDATE'])(
    'sends every answer with %s',
    (actionType) => {
      expect(answersForAction(actionType, held, components)).toBe(held)
    },
  )
})
