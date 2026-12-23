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
    service.selectionFile = path.join(root, 'selection.json')
    jest.spyOn(service, 'isEnabled').mockReturnValue(true)
  })

  const select = (value: unknown) =>
    fs.writeFileSync(service.selectionFile, JSON.stringify(value))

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

  it('ignores scenario files that disappear after discovery', () => {
    select({ T: 'under-18' })
    const internals = service as unknown as {
      findScenarioFiles: (dir: string) => string[]
    }
    const original = internals.findScenarioFiles.bind(service)
    jest
      .spyOn(internals, 'findScenarioFiles')
      .mockImplementation((dir: string) => [
        ...original(dir),
        path.join(
          root,
          'libs/application/templates/y/mocks/gone.scenario.json',
        ),
      ])
    expect(() => service.getOverride('T', 'A.a')).not.toThrow()
    expect(service.getOverride('T', 'A.a')).toBeDefined()
  })

  describe('scenario entry validation', () => {
    let warn: jest.SpyInstance
    beforeEach(() => {
      warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    })
    afterEach(() => warn.mockRestore())

    const writeScenario = (id: string, actions: unknown) =>
      fs.writeFileSync(
        path.join(
          root,
          `libs/application/templates/x/mocks/${id}.scenario.json`,
        ),
        JSON.stringify({ applicationType: 'T', name: id, actions }),
      )

    it('ignores a scenario with a typo in "response"', () => {
      writeScenario('typo', { 'A.a': { success: true, respons: { x: 1 } } })
      select({ T: 'typo' })
      expect(service.getOverride('T', 'A.a')).toBeUndefined()
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('Invalid scenario'),
        expect.anything(),
      )
    })

    it('ignores a scenario where "response" is missing', () => {
      writeScenario('missing', { 'A.a': { success: true } })
      select({ T: 'missing' })
      expect(service.getOverride('T', 'A.a')).toBeUndefined()
      expect(warn).toHaveBeenCalled()
    })

    it('ignores a failure entry with an unknown key', () => {
      writeScenario('bad-error', {
        'A.a': { success: false, eror: { title: 't', summary: 's' } },
      })
      select({ T: 'bad-error' })
      expect(service.getOverride('T', 'A.a')).toBeUndefined()
      expect(warn).toHaveBeenCalled()
    })

    it('accepts "response": null as an intentionally empty response', () => {
      writeScenario('empty', { 'A.a': { success: true, response: null } })
      select({ T: 'empty' })
      expect(service.getOverride('T', 'A.a')).toEqual({
        success: true,
        response: null,
      })
      expect(warn).not.toHaveBeenCalled()
    })
  })

  it('warns when two scenario files have the same type and id', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const otherDir = path.join(root, 'libs/application/templates/y/mocks')
    fs.mkdirSync(otherDir, { recursive: true })
    fs.writeFileSync(
      path.join(otherDir, 'under-18.scenario.json'),
      JSON.stringify({
        applicationType: 'T',
        name: 'Copy',
        actions: { 'A.a': { success: true, response: { age: 99 } } },
      }),
    )
    select({ T: 'under-18' })
    expect(service.getOverride('T', 'A.a')).toBeDefined()
    expect(warn).toHaveBeenCalledTimes(1)
    const message = String(warn.mock.calls[0][0])
    expect(message).toContain('Duplicate scenario T:under-18')
    expect(message).toContain('templates/x/mocks/under-18.scenario.json')
    expect(message).toContain('templates/y/mocks/under-18.scenario.json')
    warn.mockRestore()
  })

  describe('selection file problems', () => {
    let error: jest.SpyInstance
    beforeEach(() => {
      error = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    })
    afterEach(() => error.mockRestore())

    it('stays silent when the file is missing (mocks intentionally off)', () => {
      expect(service.getOverride('T', 'A.a')).toBeUndefined()
      expect(error).not.toHaveBeenCalled()
    })

    it('logs invalid JSON once and uses no mocks', () => {
      fs.writeFileSync(service.selectionFile, '{ not json')
      expect(service.getOverride('T', 'A.a')).toBeUndefined()
      expect(service.getOverride('T', 'A.a')).toBeUndefined()
      expect(error).toHaveBeenCalledTimes(1)
      expect(error.mock.calls[0][0]).toContain('REAL providers')
    })

    it('logs a selection of the wrong shape', () => {
      select({ T: 123 })
      expect(service.getOverride('T', 'A.a')).toBeUndefined()
      expect(error).toHaveBeenCalledTimes(1)
    })

    it('recovers once the file is fixed', () => {
      fs.writeFileSync(service.selectionFile, '{ not json')
      expect(service.getOverride('T', 'A.a')).toBeUndefined()
      select({ T: 'under-18' })
      fs.utimesSync(
        service.selectionFile,
        new Date(),
        new Date(Date.now() + 5000),
      )
      expect(service.getOverride('T', 'A.a')).toBeDefined()
    })
  })

  it('picks up selection changes without restart', () => {
    select({ T: 'under-18' })
    expect(service.getOverride('T', 'A.a')).toBeDefined()
    select({})
    fs.utimesSync(
      service.selectionFile,
      new Date(),
      new Date(Date.now() + 5000),
    )
    expect(service.getOverride('T', 'A.a')).toBeUndefined()
  })
})
