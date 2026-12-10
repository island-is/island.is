import type { OnModuleDestroy } from '@nestjs/common'
import type { Cluster } from 'ioredis'

export const STEP_UP_UNLOCK_STORE = 'STEP_UP_UNLOCK_STORE'

export interface Unlock {
  sub: string
  expiresAt: number
}

export interface UnlockStore {
  get(key: string): Promise<Unlock | null>
  set(key: string, unlock: Unlock, ttlSeconds: number): Promise<void>
}

export class RedisUnlockStore implements UnlockStore, OnModuleDestroy {
  constructor(private readonly redis: Cluster) {
    // The shared setup gives up after three retries, and a cluster that has
    // given up fails every later call. Unlocks live only here, so keep trying.
    redis.options.clusterRetryStrategy = (times) => Math.min(times * 200, 2000)
  }

  async onModuleDestroy() {
    await this.redis.quit()
  }

  async get(key: string): Promise<Unlock | null> {
    const value = await this.redis.get(key)
    if (!value) {
      return null
    }
    try {
      return JSON.parse(value) as Unlock
    } catch {
      return null
    }
  }

  async set(key: string, unlock: Unlock, ttlSeconds: number): Promise<void> {
    await this.redis.set(key, JSON.stringify(unlock), 'EX', ttlSeconds)
  }
}
