import { BadRequestException, NotFoundException } from '@nestjs/common'
import { InstitutionNationalIds } from '@island.is/application/types'
import { getApplicationTemplateByTypeId } from '@island.is/application/template-loader'
import { ValidationPipe } from '@nestjs/common'
import {
  ApplicationDevController,
  SendEventBody,
} from './applicationDev.controller'
import { isApplicationDevToolsEnabled } from './devTools'

jest.mock('@island.is/application/template-loader', () => ({
  getApplicationTemplateByTypeId: jest.fn(),
}))

const VMST = InstitutionNationalIds.VINNUMALASTOFNUN
const APPLICANT = '0101302989'

const template = {
  mapUserToRole: (nationalId: string) =>
    nationalId === APPLICANT
      ? 'applicant'
      : nationalId === VMST
      ? 'reviewer'
      : undefined,
  stateMachineConfig: {
    states: {
      review: {
        meta: {
          roles: [
            { id: 'applicant', actions: [] },
            {
              id: 'reviewer',
              actions: [{ event: 'APPROVE' }, { event: 'REJECT' }],
            },
          ],
        },
      },
    },
  },
}

const application = {
  id: 'a1',
  typeId: 'T',
  state: 'review',
  applicant: APPLICANT,
  assignees: [],
}

describe('ApplicationDevController', () => {
  const changeState = jest.fn()
  const validateIncomingEvent = jest.fn()
  let controller: ApplicationDevController

  beforeEach(() => {
    jest.resetAllMocks()
    process.env.APPLICATION_DEV_TOOLS = 'true'
    ;(getApplicationTemplateByTypeId as jest.Mock).mockResolvedValue(template)
    controller = new ApplicationDevController(
      {
        findOneById: jest
          .fn()
          .mockResolvedValue({ pruned: false, toJSON: () => application }),
      } as never,
      { validateIncomingEvent } as never,
      { changeState } as never,
      { warn: jest.fn() } as never,
    )
  })

  it('lists only actors that have a role with events in the current state', async () => {
    const res = await controller.getActors('a1')
    expect(res.actors).toEqual([
      expect.objectContaining({
        nationalId: VMST,
        role: 'reviewer',
        events: ['APPROVE', 'REJECT'],
      }),
    ])
  })

  it('picks the single actor that can send the event and changes state', async () => {
    changeState.mockResolvedValue({
      hasChanged: true,
      hasError: false,
      application: { ...application, state: 'completed' },
    })
    const res = await controller.sendEvent('a1', { event: 'APPROVE' })
    expect(validateIncomingEvent).toHaveBeenCalledWith(
      application,
      'APPROVE',
      expect.objectContaining({ nationalId: VMST }),
    )
    expect(res).toMatchObject({
      actedAs: VMST,
      before: 'review',
      after: 'completed',
    })
  })

  it('refuses everything when dev tools are not enabled', async () => {
    delete process.env.APPLICATION_DEV_TOOLS
    await expect(controller.getActors('a1')).rejects.toBeInstanceOf(
      NotFoundException,
    )
    await expect(
      controller.sendEvent('a1', { event: 'APPROVE' }),
    ).rejects.toBeInstanceOf(NotFoundException)
    expect(changeState).not.toHaveBeenCalled()
  })

  it('rejects when nobody can send the event', async () => {
    await expect(
      controller.sendEvent('a1', { event: 'NOPE' }),
    ).rejects.toBeInstanceOf(BadRequestException)
    expect(changeState).not.toHaveBeenCalled()
  })
})

describe('SendEventBody validation (same pipe options as the app)', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: false,
    transform: true,
  })
  const meta = { type: 'body' as const, metatype: SendEventBody }

  it('accepts event with and without asNationalId', async () => {
    await expect(
      pipe.transform({ event: 'APPROVE' }, meta),
    ).resolves.toBeDefined()
    await expect(
      pipe.transform({ event: 'APPROVE', asNationalId: '0101302989' }, meta),
    ).resolves.toBeDefined()
  })

  it('rejects a missing event and unknown properties', async () => {
    await expect(pipe.transform({}, meta)).rejects.toBeDefined()
    await expect(
      pipe.transform({ event: 'APPROVE', other: 1 }, meta),
    ).rejects.toBeDefined()
  })
})

describe('isApplicationDevToolsEnabled', () => {
  const OLD = process.env.APPLICATION_DEV_TOOLS
  afterEach(() => {
    process.env.APPLICATION_DEV_TOOLS = OLD
  })

  it('is off without the opt-in variable', () => {
    delete process.env.APPLICATION_DEV_TOOLS
    expect(isApplicationDevToolsEnabled()).toBe(false)
  })

  it('is on with the opt-in variable outside deployed environments', () => {
    process.env.APPLICATION_DEV_TOOLS = 'true'
    expect(isApplicationDevToolsEnabled()).toBe(true)
  })
})
