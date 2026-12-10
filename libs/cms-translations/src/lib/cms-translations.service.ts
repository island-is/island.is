import { Inject, Injectable } from '@nestjs/common'
import { GraphQLError } from 'graphql'

import { CACHE_MANAGER } from '@nestjs/cache-manager'
import { Cache as CacheManager } from 'cache-manager'
import { CmsTranslationConfig } from './cms-translations.config'
import { ConfigType } from '@nestjs/config'
import { logger } from '@island.is/logging'
import { ContentfulRepository } from '@island.is/cms'
import { Locale } from '@island.is/shared/types'

export type TranslationsDict = Record<string, string>

interface Messages {
  id: string
  is: Record<string, string>
  en: Record<string, string>
}

interface NamespaceFields {
  namespace: string
  strings?: Record<string, any>
  defaults?: Record<string, any>
  fallback?: Record<string, any>
}

const DEFAULT_LOCALE = 'is-IS'

// Declare fallbacks for locales here since they are not set in Contentful for various reasons,
// this can be replaced by fetching Contentful locales if fallback is set in the future, same format.
const locales = [
  { code: DEFAULT_LOCALE, locale: 'is', fallbackCode: null },
  { code: 'en', locale: 'en', fallbackCode: DEFAULT_LOCALE },
]

const errorHandler = (name: string) => {
  return (error: Error) => {
    logger.error(error)
    throw new GraphQLError(`Failed to resolve request in ${name}`)
  }
}

@Injectable()
export class CmsTranslationsService {
  constructor(
    private contentfulRepository: ContentfulRepository,
    @Inject(CmsTranslationConfig.KEY)
    private readonly config: ConfigType<typeof CmsTranslationConfig>,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: CacheManager,
  ) {}

  // In-flight fetches keyed by namespace. Concurrent callers (e.g. serializing
  // many applications in parallel) share one Contentful request on a cache
  // miss instead of each firing their own.
  private readonly inFlight = new Map<string, Promise<Messages>>()

  getNamespaceMessages = async (namespace: string): Promise<Messages> => {
    const cache = await this.cacheManager.get(namespace)
    if (cache) {
      return cache as Messages
    }

    const existing = this.inFlight.get(namespace)
    if (existing) {
      return existing
    }

    const promise = this.fetchNamespaceMessages(namespace).finally(() => {
      // Remove on success and failure so a rejection is never reused.
      this.inFlight.delete(namespace)
    })
    this.inFlight.set(namespace, promise)
    return promise
  }

  private fetchNamespaceMessages = async (
    namespace: string,
  ): Promise<Messages> => {
    const results = await this.contentfulRepository
      .getLocalizedEntries<NamespaceFields>('*', {
        ['content_type']: 'namespace',
        select: 'fields.strings',
        'fields.namespace': namespace,
      })
      .catch(errorHandler('getNamespace'))
    const messages = {
      id: namespace,
      is: {},
      en: {},
    } as Messages
    for (const item of results.items) {
      const strings = item.fields.strings ?? {}
      const defaultStrings = strings[DEFAULT_LOCALE] ?? {}
      for (const contentfulLocale of Object.keys(strings)) {
        const locale = locales.find(
          (item) => item.code === contentfulLocale,
        )?.locale as Locale | undefined
        // Skip locales we don't support instead of crashing the whole fetch
        if (!locale) {
          continue
        }
        const localeStrings = strings[contentfulLocale] ?? {}
        for (const key of Object.keys(strings[contentfulLocale])) {
          messages[locale][key] = localeStrings[key] || defaultStrings[key]
        }
      }
    }
    await this.cacheManager.set(
      namespace,
      messages,
      // Random jitter avoids a cache stampede; rounded because Redis
      // rejects fractional PX values ("value is not an integer").
      this.config.memCacheExpiryMilliseconds +
        Math.round(120000 * Math.random()),
    )

    return messages
  }

  groupMessages = (
    messages: Messages[],
    { namespaces, lang }: { namespaces: string[]; lang: Locale },
  ) =>
    namespaces.reduce(
      (acc, cur) => ({
        ...acc,
        ...messages.find((m) => m.id === cur)?.[lang],
      }),
      {},
    )

  getTranslations = async (
    namespaces: string[],
    lang: Locale,
  ): Promise<TranslationsDict> => {
    const messages = await Promise.all(
      namespaces.map(
        async (namespace) => await this.getNamespaceMessages(namespace),
      ),
    )

    return this.groupMessages(messages, { namespaces, lang })
  }
}
