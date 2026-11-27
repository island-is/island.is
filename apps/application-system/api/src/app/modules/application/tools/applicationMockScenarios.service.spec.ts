import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { ApplicationMockScenariosService } from './applicationMockScenarios.service'

describe('ApplicationMockScenariosService', () => {
  let root: string
  let service: ApplicationMockScenariosService

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'mocks-'))
    const dir = path.join(root, 'libs/application/templates/x/mocks')
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(
      path.join(dir, 'under-18.scenario.json'),
      JSON.stringify({
        applicationType: 'T',
        name: 'Under 18',
        actions: {
          'A.a': { success: true, response: { age: 17 } },
          'A.b': { success: false, error: { title: 't', summary: 's' } },
        },
      }),
    )
    service = new ApplicationMockScenariosService()
    service.root = root
    jest.spyOn(service, 'isEnabled').mockReturnValue(true)
  })

  const select = (value: unknown) =>
    fs.writeFileSync(
      path.join(root, '.application-mocks.local.json'),
      JSON.stringify(value),
    )

  it('returns nothing without a selection', () => {
    expect(service.getOverride('T', 'A.a')).toBeUndefined()
  })

  it('returns success and failure overrides for the selected scenario', () => {
    select({ T: 'under-18' })
    expect(service.getOverride('T', 'A.a')).toEqual({
      success: true,
      response: { age: 17 },
    })
    const failure = service.getOverride('T', 'A.b')
    expect(failure?.success).toBe(false)
    expect(service.getOverride('T', 'unknown')).toBeUndefined()
    expect(service.getOverride('Other', 'A.a')).toBeUndefined()
  })

  it('substitutes {{nationalId}} in responses', () => {
    fs.writeFileSync(
      path.join(root, 'libs/application/templates/x/mocks/p.scenario.json'),
      JSON.stringify({
        applicationType: 'T',
        name: 'P',
        actions: {
          'A.p': {
            success: true,
            response: { list: [{ kt: '{{nationalId}}' }] },
          },
        },
      }),
    )
    select({ T: 'p' })
    expect(
      service.getOverride('T', 'A.p', { nationalId: '0101302989' }),
    ).toEqual({ success: true, response: { list: [{ kt: '0101302989' }] } })
  })

  it('is disabled outside local', () => {
    select({ T: 'under-18' })
    jest.spyOn(service, 'isEnabled').mockReturnValue(false)
    expect(service.getOverride('T', 'A.a')).toBeUndefined()
  })

  it('picks up selection changes without restart', () => {
    select({ T: 'under-18' })
    expect(service.getOverride('T', 'A.a')).toBeDefined()
    select({})
    fs.utimesSync(
      path.join(root, '.application-mocks.local.json'),
      new Date(),
      new Date(Date.now() + 5000),
    )
    expect(service.getOverride('T', 'A.a')).toBeUndefined()
  })
})
