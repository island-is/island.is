import { BadRequestException } from '@nestjs/common'
import type { User } from '@island.is/auth-nest-tools'

import { SdfResolver } from '../sdf.resolver'
import { SdfActionType } from '../sdf.model'
import type { SdfService } from '../sdf.service'

const APPLICATION_ID = '00000000-0000-0000-0000-000000000001'
const user = { nationalId: '0101302989' } as User

const buildResolver = () => {
  const sdfService = {
    executeAction: jest.fn().mockRejectedValue(new Error('stop here')),
    validate: jest.fn().mockResolvedValue({ errors: [] }),
  }
  return {
    resolver: new SdfResolver(sdfService as unknown as SdfService),
    sdfService,
  }
}

const actionInput = (answers?: string) => ({
  applicationId: APPLICATION_ID,
  actionType: SdfActionType.NEXT_PAGE,
  screen: 'page',
  answers,
})

const notAnObject = ['5', '[]', 'null', '"text"', 'true']

describe('SdfResolver answers', () => {
  describe('executeAction', () => {
    it('passes no answers when none are sent', async () => {
      const { resolver, sdfService } = buildResolver()

      await expect(
        resolver.executeAction(actionInput(), 'is', user),
      ).rejects.toThrow('stop here')

      expect(sdfService.executeAction).toHaveBeenCalledWith(
        APPLICATION_ID,
        SdfActionType.NEXT_PAGE,
        undefined,
        'page',
        'is',
        user,
        undefined,
        undefined,
        undefined,
      )
    })

    it('passes the answers as an object', async () => {
      const { resolver, sdfService } = buildResolver()

      await expect(
        resolver.executeAction(
          actionInput(JSON.stringify({ name: 'Jón', 'a.b': 1 })),
          'is',
          user,
        ),
      ).rejects.toThrow('stop here')

      expect(sdfService.executeAction.mock.calls[0][2]).toEqual({
        name: 'Jón',
        'a.b': 1,
      })
    })

    it('refuses answers that are not valid JSON, without repeating them', async () => {
      const { resolver, sdfService } = buildResolver()

      const failure = await resolver
        .executeAction(actionInput('{"secret": oops'), 'is', user)
        .catch((error) => error)

      expect(failure).toBeInstanceOf(BadRequestException)
      expect(failure.message).not.toContain('secret')
      expect(sdfService.executeAction).not.toHaveBeenCalled()
    })

    it.each(notAnObject)(
      'refuses answers that are %s, not an object',
      async (value) => {
        const { resolver, sdfService } = buildResolver()

        await expect(
          resolver.executeAction(actionInput(value), 'is', user),
        ).rejects.toBeInstanceOf(BadRequestException)

        expect(sdfService.executeAction).not.toHaveBeenCalled()
      },
    )
  })

  describe('validate', () => {
    it('passes the answers as an object', async () => {
      const { resolver, sdfService } = buildResolver()

      await resolver.validate(
        actionInput(JSON.stringify({ name: 'Jón' })),
        'is',
        user,
      )

      expect(sdfService.validate.mock.calls[0][1]).toEqual({ name: 'Jón' })
    })

    it('refuses answers that are not valid JSON', async () => {
      const { resolver, sdfService } = buildResolver()

      await expect(
        resolver.validate(actionInput('{oops'), 'is', user),
      ).rejects.toBeInstanceOf(BadRequestException)

      expect(sdfService.validate).not.toHaveBeenCalled()
    })

    it.each(notAnObject)(
      'refuses answers that are %s, not an object',
      async (value) => {
        const { resolver, sdfService } = buildResolver()

        await expect(
          resolver.validate(actionInput(value), 'is', user),
        ).rejects.toBeInstanceOf(BadRequestException)

        expect(sdfService.validate).not.toHaveBeenCalled()
      },
    )
  })
})
