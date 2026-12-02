import {
  BadRequestException,
  HttpException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { Op } from 'sequelize'
import type { User } from '@island.is/auth-nest-tools'
import {
  CONTENTFUL_TOKEN_REJECTED_ERROR,
  CONTENTFUL_UNAVAILABLE_ERROR,
  TRANSLATION_WRITES_DISABLED_ERROR,
  isOwnedTranslationMessageId,
} from '@island.is/application/utils'
import { logger } from '@island.is/logging'
import { retry } from '@island.is/shared/utils/server'
import { Features } from '@island.is/feature-flags'
import { FeatureFlagService } from '@island.is/nest/feature-flags'
import type { EntryProps, PlainClientAPI } from 'contentful-management'
import {
  CONTENTFUL_MANAGEMENT_CLIENT,
  CONTENTFUL_NAMESPACE_CONTENT_TYPE,
  ContentfulTranslationRow,
  DEFAULT_LOCALE,
  ENGLISH_LOCALE,
  NamespaceEntryFields,
} from '@island.is/application/api/core'
import {
  ApplicationTranslationPublish,
  TranslationPublishAction,
} from './application-translation-publish.model'

const getContentfulErrorStatus = (error: unknown): number | undefined => {
  try {
    const status = JSON.parse((error as Error).message)?.status
    return typeof status === 'number' ? status : undefined
  } catch {
    return undefined
  }
}

const NETWORK_ERROR_CODES = [
  'ECONNABORTED',
  'ECONNREFUSED',
  'ECONNRESET',
  'EAI_AGAIN',
  'ENOTFOUND',
  'ETIMEDOUT',
]

const isNetworkError = (error: unknown): boolean =>
  NETWORK_ERROR_CODES.includes((error as { code?: string })?.code ?? '')

const WRITE_COALESCE_MS = 3000
const PUBLISH_HISTORY_PAGE_SIZE = 25
const FAILED_USER_LOOKUP_TTL_MS = 5 * 60 * 1000

export interface UpsertTranslationInput {
  namespace: string
  messageKey: string
  valueIs?: string
  valueEn?: string
}

export interface PublishHistoryItem {
  id?: string
  namespace: string
  publishedAt: Date
  publishedByName?: string
  onBehalfOfName?: string
  rolledBackToPublishedAt?: Date
  publishedInContentfulByName?: string
  publisherNameUnavailable?: boolean
}

export interface PublishHistoryPage {
  items: PublishHistoryItem[]
  nextSkip?: number
}

export interface PublishActor {
  actorName: string
  onBehalfOfName?: string | null
}

export const assertMessageKeyBelongsToNamespace = (
  namespace: string,
  messageKey: string,
): void => {
  if (!isOwnedTranslationMessageId(messageKey, [namespace])) {
    throw new BadRequestException(`messageKey must start with "${namespace}:"`)
  }
}

@Injectable()
export class ApplicationTranslationService {
  constructor(
    @Inject(CONTENTFUL_MANAGEMENT_CLIENT)
    private readonly managementClient: PlainClientAPI,
    @Inject(FeatureFlagService)
    private readonly featureFlagService: FeatureFlagService,
    @InjectModel(ApplicationTranslationPublish)
    private readonly publishModel: typeof ApplicationTranslationPublish,
  ) {}

  private readonly contentfulUserNames = new Map<string, string>()
  private readonly failedUserLookups = new Map<string, number>()
  private currentContentfulUserId?: string

  private readonly pendingWrites = new Map<
    string,
    {
      inputs: UpsertTranslationInput[]
      flush: Promise<EntryProps<NamespaceEntryFields>>
    }
  >()

  private async assertWritesEnabled(user: User): Promise<void> {
    const readOnly = await this.featureFlagService.getValue(
      Features.isApplicationTranslationWorkspaceReadOnlyEnabled,
      false,
      user,
    )
    if (readOnly) {
      throw new ServiceUnavailableException(TRANSLATION_WRITES_DISABLED_ERROR)
    }
  }

  private withConflictRetry<T>(fn: () => Promise<T>): Promise<T> {
    return retry(fn, {
      maxRetries: 5,
      shouldRetryOnError: (e) => e.name === 'VersionMismatch',
      logPrefix: 'ApplicationTranslationService Contentful write',
      logger,
    })
  }

  private coalescedMerge(
    namespace: string,
    inputs: UpsertTranslationInput[],
  ): Promise<EntryProps<NamespaceEntryFields>> {
    const existing = this.pendingWrites.get(namespace)
    if (existing) {
      existing.inputs.push(...inputs)
      return existing.flush
    }

    const bucket: {
      inputs: UpsertTranslationInput[]
      flush: Promise<EntryProps<NamespaceEntryFields>>
    } = {
      inputs: [...inputs],
      flush: undefined as unknown as Promise<EntryProps<NamespaceEntryFields>>,
    }

    bucket.flush = new Promise<EntryProps<NamespaceEntryFields>>(
      (resolve, reject) => {
        setTimeout(() => {
          this.pendingWrites.delete(namespace)
          this.withConflictRetry(() =>
            this.mergeTranslationsIntoEntry(namespace, bucket.inputs),
          ).then(resolve, reject)
        }, WRITE_COALESCE_MS)
      },
    )

    this.pendingWrites.set(namespace, bucket)
    return bucket.flush
  }

  private async resolveNamespaceEntry(
    namespace: string,
  ): Promise<EntryProps<NamespaceEntryFields> | null> {
    try {
      return await this.managementClient.entry.get<NamespaceEntryFields>({
        entryId: namespace,
      })
    } catch (error) {
      if ((error as { name?: string })?.name !== 'NotFound') {
        throw error
      }
    }

    const matches =
      await this.managementClient.entry.getMany<NamespaceEntryFields>({
        query: {
          content_type: CONTENTFUL_NAMESPACE_CONTENT_TYPE,
          'fields.namespace': namespace,
          limit: 2,
        },
      })

    if (matches.items.length === 0) {
      return null
    }

    if (matches.items.length > 1) {
      logger.error(
        `Multiple Contentful namespace entries match fields.namespace="${namespace}"`,
      )
      throw new BadRequestException(
        `Multiple Contentful namespace entries match fields.namespace="${namespace}"`,
      )
    }

    logger.warn(
      `Namespace "${namespace}" resolved via fields.namespace fallback search (sys.id: ${matches.items[0].sys.id}) -- this should not normally happen`,
    )

    return matches.items[0]
  }

  private assertNamespaceEntry(
    entry: EntryProps<NamespaceEntryFields>,
    namespace: string,
  ): void {
    const actualNamespace = entry.fields.namespace?.[DEFAULT_LOCALE]
    if (
      entry.sys.contentType.sys.id !== CONTENTFUL_NAMESPACE_CONTENT_TYPE ||
      actualNamespace !== namespace
    ) {
      logger.error(
        `Contentful entry mismatch: expected namespace "${namespace}", got sys.id="${entry.sys.id}", contentType="${entry.sys.contentType.sys.id}", fields.namespace="${actualNamespace}"`,
      )
      throw new BadRequestException(
        `Resolved Contentful entry does not match namespace ${namespace}`,
      )
    }
  }

  private async getVerifiedNamespaceEntry(
    namespace: string,
  ): Promise<EntryProps<NamespaceEntryFields>> {
    const entry = await this.resolveNamespaceEntry(namespace)

    if (!entry) {
      throw new BadRequestException(
        `Namespace "${namespace}" has not been extracted to Contentful yet; run "yarn nx run <project>:extract-strings"`,
      )
    }

    this.assertNamespaceEntry(entry, namespace)

    return entry
  }

  private static findPublishSnapshot<
    T extends {
      sys: { snapshotType?: string; createdAt: string }
      snapshot: { sys: { version: number } }
    },
  >(items: T[], expectedVersion?: number): T | undefined {
    const publishSnapshots = items
      .filter((item) => item.sys.snapshotType === 'publish')
      .sort(
        (a, b) =>
          new Date(b.sys.createdAt).getTime() -
          new Date(a.sys.createdAt).getTime(),
      )

    if (expectedVersion === undefined) {
      return publishSnapshots[0]
    }

    return publishSnapshots.find(
      (item) => item.snapshot.sys.version === expectedVersion,
    )
  }

  private async getPublishedNamespaceFields(
    namespace: string,
    draftEntry: EntryProps<NamespaceEntryFields>,
  ): Promise<NamespaceEntryFields | null> {
    if (draftEntry.sys.publishedVersion === undefined) {
      return null
    }

    const snapshots =
      await this.managementClient.snapshot.getManyForEntry<NamespaceEntryFields>(
        { entryId: draftEntry.sys.id, query: { limit: 5 } },
      )

    const latestPublish = ApplicationTranslationService.findPublishSnapshot(
      snapshots.items,
    )

    return latestPublish?.snapshot.fields ?? null
  }

  private buildTranslationRows(
    namespace: string,
    draftFields: NamespaceEntryFields,
    publishedFields: NamespaceEntryFields | null,
    entrySys: { createdAt: string; updatedAt: string },
  ): ContentfulTranslationRow[] {
    const draftIs = draftFields.strings?.[DEFAULT_LOCALE] ?? {}
    const draftEn = draftFields.strings?.[ENGLISH_LOCALE] ?? {}
    const draftDefaults = draftFields.defaults?.[DEFAULT_LOCALE] ?? {}
    const publishedIs = publishedFields?.strings?.[DEFAULT_LOCALE] ?? {}
    const publishedEn = publishedFields?.strings?.[ENGLISH_LOCALE] ?? {}

    const keys = new Set([
      ...Object.keys(draftIs),
      ...Object.keys(draftEn),
      ...Object.keys(publishedIs),
      ...Object.keys(publishedEn),
    ])

    const created = new Date(entrySys.createdAt)
    const modified = new Date(entrySys.updatedAt)

    return Array.from(keys)
      .sort()
      .map((messageKey) => {
        const valueIs = publishedIs[messageKey] ?? ''
        const valueEn = publishedEn[messageKey]
        const rawDraftIs = draftIs[messageKey]
        const rawDraftEn = draftEn[messageKey]

        const draftValueIs =
          rawDraftIs !== undefined && rawDraftIs !== valueIs ? rawDraftIs : null
        const draftValueEn =
          rawDraftEn !== undefined && rawDraftEn !== (valueEn ?? '')
            ? rawDraftEn
            : null

        return {
          id: `${namespace}:${messageKey}`,
          namespace,
          messageKey,
          valueIs,
          valueEn,
          defaultMessage: draftDefaults[messageKey]?.defaultMessage,
          draftValueIs,
          draftValueEn,
          created,
          modified,
        }
      })
  }

  async getTranslationsByNamespace(
    namespace: string,
  ): Promise<ContentfulTranslationRow[]> {
    try {
      const draftEntry = await this.getVerifiedNamespaceEntry(namespace)
      return await this.buildRowsForEntry(namespace, draftEntry)
    } catch (error) {
      if (error instanceof HttpException) {
        throw error
      }
      const status = getContentfulErrorStatus(error)
      if (status === undefined && !isNetworkError(error)) {
        throw error
      }
      logger.error(
        `Unable to read namespace "${namespace}" from Contentful: ${
          (error as Error)?.message
        }`,
      )
      throw new ServiceUnavailableException(
        status === 401 || status === 403
          ? CONTENTFUL_TOKEN_REJECTED_ERROR
          : CONTENTFUL_UNAVAILABLE_ERROR,
      )
    }
  }

  private async buildRowsForEntry(
    namespace: string,
    draftEntry: EntryProps<NamespaceEntryFields>,
  ): Promise<ContentfulTranslationRow[]> {
    const publishedFields = await this.getPublishedNamespaceFields(
      namespace,
      draftEntry,
    )

    return this.buildTranslationRows(
      namespace,
      draftEntry.fields,
      publishedFields,
      {
        createdAt: draftEntry.sys.createdAt as string,
        updatedAt: draftEntry.sys.updatedAt as string,
      },
    )
  }

  private buildUpdatedFields(
    entry: EntryProps<NamespaceEntryFields>,
    stringsIs: Record<string, string>,
    stringsEn: Record<string, string>,
  ): NamespaceEntryFields {
    return {
      ...entry.fields,
      strings: {
        ...entry.fields.strings,
        [DEFAULT_LOCALE]: stringsIs,
        [ENGLISH_LOCALE]: stringsEn,
      },
    }
  }

  private async mergeTranslationsIntoEntry(
    namespace: string,
    inputs: UpsertTranslationInput[],
  ): Promise<EntryProps<NamespaceEntryFields>> {
    const entry = await this.getVerifiedNamespaceEntry(namespace)

    const stringsIs = { ...(entry.fields.strings?.[DEFAULT_LOCALE] ?? {}) }
    const stringsEn = { ...(entry.fields.strings?.[ENGLISH_LOCALE] ?? {}) }
    let changed = false

    for (const input of inputs) {
      if (
        input.valueIs !== undefined &&
        stringsIs[input.messageKey] !== input.valueIs
      ) {
        stringsIs[input.messageKey] = input.valueIs
        changed = true
      }
      if (
        input.valueEn !== undefined &&
        stringsEn[input.messageKey] !== input.valueEn
      ) {
        stringsEn[input.messageKey] = input.valueEn
        changed = true
      }
    }

    if (!changed) {
      return entry
    }

    return this.managementClient.entry.update<NamespaceEntryFields>(
      { entryId: entry.sys.id },
      {
        ...entry,
        fields: this.buildUpdatedFields(entry, stringsIs, stringsEn),
      },
    )
  }

  async bulkUpsertTranslations(
    translations: UpsertTranslationInput[],
    user: User,
  ): Promise<ContentfulTranslationRow[]> {
    await this.assertWritesEnabled(user)

    for (const input of translations) {
      assertMessageKeyBelongsToNamespace(input.namespace, input.messageKey)
    }

    const inputsByNamespace = new Map<string, UpsertTranslationInput[]>()
    for (const input of translations) {
      const group = inputsByNamespace.get(input.namespace) ?? []
      group.push(input)
      inputsByNamespace.set(input.namespace, group)
    }

    const namespaceEntries = Array.from(inputsByNamespace.entries())
    const results = await Promise.allSettled(
      namespaceEntries.map(async ([namespace, inputs]) => {
        const draftEntry = await this.coalescedMerge(namespace, inputs)
        const namespaceRows = await this.buildRowsForEntry(
          namespace,
          draftEntry,
        )
        const requestedKeys = new Set(inputs.map((i) => i.messageKey))
        return namespaceRows.filter((row) => requestedKeys.has(row.messageKey))
      }),
    )

    const rows: ContentfulTranslationRow[] = []
    const failedNamespaces: string[] = []

    results.forEach((result, index) => {
      const [namespace] = namespaceEntries[index]
      if (result.status === 'fulfilled') {
        rows.push(...result.value)
      } else {
        logger.error(
          `Failed to save translations for namespace "${namespace}"`,
          result.reason as Error,
        )
        failedNamespaces.push(namespace)
      }
    })

    if (failedNamespaces.length > 0) {
      throw new BadRequestException({
        statusCode: 400,
        message: `Failed to save translations for namespace(s): ${failedNamespaces.join(
          ', ',
        )}`,
        rows,
        failedNamespaces,
      })
    }

    return rows
  }

  private async getLatestPublishSnapshot(
    namespace: string,
    publishedEntry: EntryProps<NamespaceEntryFields>,
  ): Promise<PublishHistoryItem> {
    const expectedVersion = publishedEntry.sys.version

    const findSnapshot = async () => {
      const snapshots =
        await this.managementClient.snapshot.getManyForEntry<NamespaceEntryFields>(
          { entryId: publishedEntry.sys.id, query: { limit: 5 } },
        )

      return ApplicationTranslationService.findPublishSnapshot(
        snapshots.items,
        expectedVersion,
      )
    }

    try {
      const latest = await retry(
        async () => {
          const match = await findSnapshot()
          if (!match) {
            throw new Error('CONTENTFUL_PUBLISH_SNAPSHOT_PENDING')
          }
          return match
        },
        {
          maxRetries: 8,
          retryDelayMs: 750,
          shouldRetryOnError: (e) =>
            e.message === 'CONTENTFUL_PUBLISH_SNAPSHOT_PENDING',
        },
      )

      return {
        id: latest.sys.id,
        namespace,
        publishedAt: new Date(latest.sys.createdAt),
      }
    } catch (error) {
      logger.warn(
        `Publish snapshot for namespace "${namespace}" unavailable after publishing`,
        { message: error instanceof Error ? error.message : String(error) },
      )

      return {
        namespace,
        publishedAt: new Date(publishedEntry.sys.publishedAt ?? Date.now()),
      }
    }
  }

  private async recordPublish(
    item: PublishHistoryItem,
    action: TranslationPublishAction,
    actor: PublishActor,
    rolledBackTo?: { snapshotId: string; publishedAt: Date },
  ): Promise<PublishHistoryItem> {
    if (!item.id) {
      logger.error(
        `Translation ${action} for namespace "${item.namespace}" has no snapshot id; no publish record written`,
      )
      return item
    }

    const onBehalfOfName = actor.onBehalfOfName?.trim() || undefined

    try {
      await this.publishModel.create({
        namespace: item.namespace,
        action,
        contentfulSnapshotId: item.id,
        actorName: actor.actorName,
        onBehalfOfName,
        rolledBackToSnapshotId: rolledBackTo?.snapshotId,
        rolledBackToPublishedAt: rolledBackTo?.publishedAt,
      })
    } catch (error) {
      logger.error(
        `Failed to write translation publish record for namespace "${item.namespace}", snapshot "${item.id}"`,
        { message: error instanceof Error ? error.message : String(error) },
      )
      return item
    }

    return {
      ...item,
      publishedByName: actor.actorName,
      onBehalfOfName,
      rolledBackToPublishedAt: rolledBackTo?.publishedAt,
    }
  }

  async publishTranslations(
    namespace: string,
    user: User,
    actor: PublishActor,
  ): Promise<PublishHistoryItem> {
    await this.assertWritesEnabled(user)

    const publishedEntry = await this.withConflictRetry(async () => {
      const entry = await this.getVerifiedNamespaceEntry(namespace)

      return this.managementClient.entry.publish<NamespaceEntryFields>(
        { entryId: entry.sys.id },
        entry,
      )
    })

    const item = await this.getLatestPublishSnapshot(namespace, publishedEntry)

    return this.recordPublish(item, TranslationPublishAction.PUBLISH, actor)
  }

  async getPublishHistory(
    namespace: string,
    limit = PUBLISH_HISTORY_PAGE_SIZE,
    skip = 0,
  ): Promise<PublishHistoryPage> {
    const { sys } = await this.getVerifiedNamespaceEntry(namespace)
    const createdByBySnapshot = new Map<string, string>()

    const page =
      await this.managementClient.snapshot.getManyForEntry<NamespaceEntryFields>(
        {
          entryId: sys.id,
          query: {
            select: 'sys',
            order: '-sys.createdAt',
            limit: limit + 1,
            skip,
          },
        },
      )

    const sorted: PublishHistoryItem[] = []
    for (const item of page.items.slice(0, limit)) {
      if (item.sys.snapshotType === 'publish') {
        sorted.push({
          id: item.sys.id,
          namespace,
          publishedAt: new Date(item.sys.createdAt),
        })
        const createdById = item.sys.createdBy?.sys.id
        if (createdById) {
          createdByBySnapshot.set(item.sys.id, createdById)
        }
      }
    }

    sorted.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())

    const nextSkip = page.items.length > limit ? skip + limit : undefined

    const records = await this.publishModel.findAll({
      where: {
        contentfulSnapshotId: { [Op.in]: sorted.flatMap((i) => i.id ?? []) },
      },
    })
    const recordBySnapshot = new Map(
      records.map((record) => [record.contentfulSnapshotId, record]),
    )

    const unrecorded = sorted.filter(
      (item) => item.id && !recordBySnapshot.has(item.id),
    )
    const contentfulPublishers = await this.resolveContentfulPublishers(
      unrecorded.flatMap(
        (item) => createdByBySnapshot.get(item.id ?? '') ?? [],
      ),
    )

    const items = sorted.map((item) => {
      const record = item.id ? recordBySnapshot.get(item.id) : undefined
      if (record) {
        return {
          ...item,
          publishedByName: record.actorName,
          onBehalfOfName: record.onBehalfOfName ?? undefined,
          rolledBackToPublishedAt: record.rolledBackToPublishedAt ?? undefined,
        }
      }

      const createdById = item.id ? createdByBySnapshot.get(item.id) : undefined
      if (!createdById || !contentfulPublishers) {
        return item
      }
      const name = contentfulPublishers.get(createdById)
      return name
        ? { ...item, publishedInContentfulByName: name }
        : { ...item, publisherNameUnavailable: true }
    })

    return { items, nextSkip }
  }

  private async resolveContentfulPublishers(
    userIds: string[],
  ): Promise<Map<string, string> | null> {
    if (userIds.length === 0) {
      return new Map()
    }

    try {
      if (!this.currentContentfulUserId) {
        const current = await this.managementClient.user.getCurrent()
        this.currentContentfulUserId = current.sys.id
      }
    } catch (error) {
      logger.warn('Could not resolve the Contentful token user', {
        message: error instanceof Error ? error.message : String(error),
      })
      return null
    }

    const unknown = [...new Set(userIds)].filter(
      (id) =>
        id !== this.currentContentfulUserId &&
        !this.contentfulUserNames.has(id) &&
        (this.failedUserLookups.get(id) ?? 0) < Date.now(),
    )

    await Promise.all(
      unknown.map(async (userId) => {
        try {
          const user = await this.managementClient.user.getForSpace({ userId })
          const name = `${user.firstName} ${user.lastName}`.trim()
          if (name) {
            this.contentfulUserNames.set(userId, name)
          } else {
            this.failedUserLookups.set(
              userId,
              Date.now() + FAILED_USER_LOOKUP_TTL_MS,
            )
          }
        } catch (error) {
          this.failedUserLookups.set(
            userId,
            Date.now() + FAILED_USER_LOOKUP_TTL_MS,
          )
          logger.warn(`Could not resolve Contentful user "${userId}"`, {
            message: error instanceof Error ? error.message : String(error),
          })
        }
      }),
    )

    return this.contentfulUserNames
  }

  async rollbackToPublish(
    snapshotId: string,
    namespace: string,
    user: User,
    actor: PublishActor,
  ): Promise<PublishHistoryItem | null> {
    await this.assertWritesEnabled(user)

    const { sys } = await this.getVerifiedNamespaceEntry(namespace)

    let targetSnapshot
    try {
      targetSnapshot =
        await this.managementClient.snapshot.getForEntry<NamespaceEntryFields>({
          entryId: sys.id,
          snapshotId,
        })
    } catch (error) {
      if ((error as { name?: string })?.name === 'NotFound') {
        return null
      }
      throw error
    }

    const publishedEntry = await this.withConflictRetry(async () => {
      const entry = await this.getVerifiedNamespaceEntry(namespace)

      const targetIs =
        targetSnapshot.snapshot.fields.strings?.[DEFAULT_LOCALE] ?? {}
      const targetEn =
        targetSnapshot.snapshot.fields.strings?.[ENGLISH_LOCALE] ?? {}
      const currentIs = entry.fields.strings?.[DEFAULT_LOCALE] ?? {}
      const currentEn = entry.fields.strings?.[ENGLISH_LOCALE] ?? {}

      const keys = new Set([
        ...Object.keys(currentIs),
        ...Object.keys(currentEn),
        ...Object.keys(targetIs),
        ...Object.keys(targetEn),
      ])

      const mergedIs: Record<string, string> = {}
      const mergedEn: Record<string, string> = {}
      for (const key of keys) {
        mergedIs[key] = targetIs[key] ?? ''
        mergedEn[key] = targetEn[key] ?? ''
      }

      const updated =
        await this.managementClient.entry.update<NamespaceEntryFields>(
          { entryId: entry.sys.id },
          {
            ...entry,
            fields: this.buildUpdatedFields(entry, mergedIs, mergedEn),
          },
        )

      return this.managementClient.entry.publish<NamespaceEntryFields>(
        { entryId: updated.sys.id },
        updated,
      )
    })

    const item = await this.getLatestPublishSnapshot(namespace, publishedEntry)

    return this.recordPublish(item, TranslationPublishAction.ROLLBACK, actor, {
      snapshotId,
      publishedAt: new Date(targetSnapshot.sys.createdAt),
    })
  }
}
