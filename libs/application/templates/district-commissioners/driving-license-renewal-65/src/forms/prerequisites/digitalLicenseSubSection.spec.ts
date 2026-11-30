import { digitalLicenseSubSection } from './digitalLicenseSubSection'

const collectFields = (node: unknown): Array<Record<string, unknown>> => {
  const item = node as { children?: unknown[] } & Record<string, unknown>
  const kids = Array.isArray(item?.children)
    ? item.children.flatMap(collectFields)
    : []
  return [item, ...kids]
}

describe('digitalLicenseSubSection', () => {
  it('always renders', () => {
    expect(digitalLicenseSubSection.condition).toBeUndefined()
  })

  it('renders an info alert and persists nothing', () => {
    const fields = collectFields(digitalLicenseSubSection)
    const alert = fields.find((f) => f.id === 'digitalLicenseAlert')
    expect(alert).toBeDefined()
    expect(alert?.alertType).toBe('info')
    expect(alert?.doesNotRequireAnswer).toBe(true)
  })
})
