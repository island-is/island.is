import type { Cluster } from 'ioredis'

import { RedisUnlockStore } from './step-up.store'

describe('RedisUnlockStore', () => {
  it('keeps reconnecting to Redis after a long outage', () => {
    const redis = {
      options: { clusterRetryStrategy: () => undefined },
    } as unknown as Cluster

    new RedisUnlockStore(redis)

    const retry = redis.options.clusterRetryStrategy as (
      times: number,
    ) => number | undefined
    expect(retry(3)).toBe(600)
    expect(retry(100)).toBe(2000)
  })
})
