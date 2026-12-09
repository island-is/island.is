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

export class RedisUnlockStore implements UnlockStore {
  constructor(private readonly redis: Cluster) {}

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
