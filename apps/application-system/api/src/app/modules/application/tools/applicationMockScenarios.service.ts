import { Injectable } from '@nestjs/common'
import * as fs from 'fs'
import * as path from 'path'
import { z } from 'zod'
import { PerformActionResult } from '@island.is/application/types'
import { TemplateApiError } from '@island.is/nest/problem'
import { isRunningOnEnvironment } from '@island.is/shared/utils'

/**
 * Mock scenarios for template api actions, meant for local use.
 * See libs/application/docs/mock-system/README.md.
 *
 * - Scenario files: `**\/mocks/*.scenario.json` under libs/application/templates.
 * - Selection: a git-ignored JSON file (default <repo root>/tmp/application-mocks.json,
 *   override with APPLICATION_MOCKS_FILE), e.g. { "ExampleCommonActions": "reference-data" }
 *   (application type -> scenario id). Remove an entry (or the file) to call the real services.
 * - Both files are re-read when their mtime changes, so no restart is needed.
 */

// Entries are strict so a typo such as "respons" is reported when the file is
// read instead of silently returning `response: undefined`.
const ActionMockSchema = z.union([
  z
    .object({ success: z.literal(true), response: z.unknown() })
    .strict()
    .refine((v) => 'response' in v, {
      message: '"response" is required (use null for an empty response)',
      path: ['response'],
    }),
  z
    .object({
      success: z.literal(false),
      error: z.object({
        title: z.string(),
        summary: z.string(),
        statusCode: z.number().int().default(500),
      }),
    })
    .strict(),
])

export const ScenarioSchema = z.object({
  /** Unique id used in the selection file. Defaults to the file name. */
  id: z.string().optional(),
  applicationType: z.string(),
  name: z.string(),
  description: z.string().optional(),
  /** Keyed by TemplateApi.actionId, e.g. "NationalRegistry.nationalRegistry" */
  actions: z.record(ActionMockSchema),
})

export type MockScenario = z.infer<typeof ScenarioSchema> & { id: string }

/**
 * Placeholders usable inside string values of a scenario's `response`, so a
 * scenario works for whichever user is logged in:
 *   {{nationalId}}  national id of the user the action runs for
 */
export type MockVars = { nationalId?: string }

const substitute = (value: unknown, vars: MockVars): unknown => {
  if (typeof value === 'string') {
    return value.replace(/\{\{nationalId\}\}/g, vars.nationalId ?? '')
  }
  if (Array.isArray(value)) return value.map((v) => substitute(v, vars))
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, substitute(v, vars)]),
    )
  }
  return value
}

const defaultSelectionFile = () =>
  process.env.APPLICATION_MOCKS_FILE ??
  path.join(process.cwd(), 'tmp', 'application-mocks.json')
const SCENARIO_SUFFIX = '.scenario.json'
const TEMPLATES_DIR = path.join('libs', 'application', 'templates')

@Injectable()
export class ApplicationMockScenariosService {
  private selection: Record<string, string> = {}
  private selectionMtime = 0
  private scenarios = new Map<string, MockScenario>()
  private scenariosSignature = ''

  /** Workspace root (nx runs the api from there). Overridable in tests. */
  root = process.cwd()
  /** Where the active scenarios are chosen. Overridable in tests. */
  selectionFile = defaultSelectionFile()
  private loggedSelectionFile = false

  /** Off in known deployed environments; see the comment below for what is not covered. */
  isEnabled(): boolean {
    // `local` needs NODE_ENV=development, which nx serve may not set, so
    // anything that is not a known deployed environment counts, including an
    // environment with an unrecognised name. The only opt-in is the git-ignored
    // selection file, which is not present in deployed images.
    return !(['production', 'staging', 'dev'] as const).some((env) =>
      isRunningOnEnvironment(env),
    )
  }

  /**
   * Returns a mocked result for the action, or undefined if no active
   * scenario overrides it (the real action should then run).
   */
  getOverride(
    applicationType: string,
    actionId: string,
    vars: MockVars = {},
  ): PerformActionResult | undefined {
    if (!this.isEnabled()) return undefined

    if (!this.loggedSelectionFile) {
      this.loggedSelectionFile = true
      console.log(
        `[application-mocks] Reading active scenarios from ${this.selectionFile}`,
      )
    }
    this.refreshSelection()
    const scenarioId = this.selection[applicationType]
    if (!scenarioId) return undefined

    this.refreshScenarios()
    const scenario = this.scenarios.get(`${applicationType}:${scenarioId}`)
    if (!scenario) {
      this.warnOnce(
        `${applicationType}:${scenarioId}`,
        `No scenario "${scenarioId}" for ${applicationType}. Available: ${
          this.listScenarios(applicationType)
            .map((s) => s.id)
            .join(', ') || 'none'
        }`,
      )
      return undefined
    }
    const mock = scenario.actions[actionId]
    if (!mock) return undefined
    console.log(
      `[application-mocks] ${applicationType}/${scenarioId} mocks ${actionId}`,
    )

    if (mock.success) {
      return {
        success: true,
        response: substitute(mock.response, vars),
      }
    }
    return {
      success: false,
      error: new TemplateApiError(
        { title: mock.error.title, summary: mock.error.summary },
        mock.error.statusCode,
      ),
    }
  }

  private warned = new Set<string>()
  private warnOnce(key: string, message: string) {
    if (this.warned.has(key)) return
    this.warned.add(key)
    console.warn(`[application-mocks] ${message}`)
  }

  listScenarios(applicationType?: string): MockScenario[] {
    this.refreshScenarios()
    return [...this.scenarios.values()].filter(
      (s) => !applicationType || s.applicationType === applicationType,
    )
  }

  private refreshSelection() {
    const file = this.selectionFile
    let mtime: number
    try {
      mtime = fs.statSync(file).mtimeMs
    } catch (e) {
      // A missing file is the intentional way to turn mocks off.
      this.selection = {}
      this.selectionMtime = 0
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.reportInvalidSelection(file, e)
      }
      return
    }

    if (mtime === this.selectionMtime) return
    this.selectionMtime = mtime
    try {
      this.selection = z
        .record(z.string())
        .parse(JSON.parse(fs.readFileSync(file, 'utf8')))
    } catch (e) {
      // Do not silently fall back to the real providers: that looks exactly
      // like a working mock. Log it (once per file change) and use no mocks.
      this.selection = {}
      this.reportInvalidSelection(file, e)
    }
  }

  private lastSelectionError?: string
  private reportInvalidSelection(file: string, error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    const key = `${file}:${this.selectionMtime}:${message}`
    if (key === this.lastSelectionError) return
    this.lastSelectionError = key
    console.error(
      `[application-mocks] Could not use selection file ${file}. No scenario is active, so REAL providers will be called until it is fixed: ${message}`,
    )
  }

  private refreshScenarios() {
    // A file can disappear between discovery and stat (branch switch, editor
    // save). Skip it instead of failing the whole action run; the next call
    // computes a new signature and retries.
    const files: string[] = []
    const parts: string[] = []
    for (const file of this.findScenarioFiles(
      path.join(this.root, TEMPLATES_DIR),
    )) {
      try {
        parts.push(`${file}:${fs.statSync(file).mtimeMs}`)
        files.push(file)
      } catch {
        // gone, ignore
      }
    }
    const signature = parts.join('|')
    if (signature === this.scenariosSignature) return
    this.scenariosSignature = signature
    this.scenarios.clear()
    const sources = new Map<string, string>()

    for (const file of files) {
      try {
        const parsed = ScenarioSchema.parse(
          JSON.parse(fs.readFileSync(file, 'utf8')),
        )
        const id = parsed.id ?? path.basename(file, SCENARIO_SUFFIX)
        const key = `${parsed.applicationType}:${id}`
        const earlier = sources.get(key)
        if (earlier) {
          console.warn(
            `[application-mocks] Duplicate scenario ${key}: ${file} replaces ${earlier}. Give one of them a different id.`,
          )
        }
        sources.set(key, file)
        this.scenarios.set(key, { ...parsed, id })
      } catch (e) {
        console.warn(`[application-mocks] Invalid scenario ${file}:`, e)
      }
    }
  }

  private findScenarioFiles(dir: string): string[] {
    const result: string[] = []
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return result
    }
    for (const entry of entries) {
      if (entry.name === 'node_modules') continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        result.push(...this.findScenarioFiles(full))
      } else if (entry.name.endsWith(SCENARIO_SUFFIX)) {
        result.push(full)
      }
    }
    return result
  }
}
