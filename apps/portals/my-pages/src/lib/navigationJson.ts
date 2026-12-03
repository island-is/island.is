import { join, relative } from 'node:path'
import * as ts from 'typescript'

export interface NavigationJsonMessage {
  id: string
  defaultMessage: string
}

export interface NavigationJsonItem {
  name: NavigationJsonMessage | string
  path?: string
  description?: NavigationJsonMessage
  navHide?: boolean
  external?: boolean
  featureFlags?: string[]
  children?: NavigationJsonItem[]
}

export interface NavigationSourceFiles {
  masterNavigation: string
  modules: string
  features: string
  moduleSources: RegExp
}

export const navigationSourceFiles = (
  workspaceRoot: string,
): NavigationSourceFiles => ({
  masterNavigation: join(
    workspaceRoot,
    'apps/portals/my-pages/src/lib/masterNavigation.ts',
  ),
  modules: join(workspaceRoot, 'apps/portals/my-pages/src/lib/modules.ts'),
  features: join(workspaceRoot, 'libs/feature-flags/src/lib/features.ts'),
  moduleSources:
    /\/(libs\/portals\/(my-pages|shared-modules\/delegations)\/.*\/src|apps\/portals\/my-pages\/src)\//,
})

export const createNavigationProgram = (
  workspaceRoot: string,
  files: NavigationSourceFiles,
): ts.Program => {
  const config = ts.readConfigFile(
    join(workspaceRoot, 'tsconfig.base.json'),
    ts.sys.readFile,
  )
  const parsed = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    workspaceRoot,
  )
  return ts.createProgram({
    rootNames: [files.masterNavigation, files.modules, files.features],
    options: {
      ...parsed.options,
      jsx: ts.JsxEmit.ReactJSX,
      noEmit: true,
      skipLibCheck: true,
      types: [],
    },
  })
}

const locate = (node: ts.Node): string => {
  const file = node.getSourceFile()
  const { line } = file.getLineAndCharacterOfPosition(node.getStart(file))
  return `${relative(process.cwd(), file.fileName)}:${line + 1}`
}

const locatedError = (node: ts.Node, message: string): Error =>
  new Error(`navigation.json: ${message} in ${locate(node)}`)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const unwrap = (node: ts.Expression): ts.Expression =>
  ts.isParenthesizedExpression(node) ||
  ts.isAsExpression(node) ||
  ts.isSatisfiesExpression(node)
    ? unwrap(node.expression)
    : node

const isDefineMessageCall = (call: ts.CallExpression): boolean =>
  ts.isIdentifier(call.expression) &&
  (call.expression.text === 'defineMessages' ||
    call.expression.text === 'defineMessage')

const propertyKey = (name: ts.PropertyName): string => {
  if (
    ts.isIdentifier(name) ||
    ts.isStringLiteral(name) ||
    ts.isNumericLiteral(name)
  ) {
    return name.text
  }
  throw locatedError(name, 'computed property key')
}

const hasOwnPropertyAssignment = (
  node: ts.ObjectLiteralExpression,
  name: string,
): boolean =>
  node.properties.some(
    (property) =>
      ts.isPropertyAssignment(property) &&
      (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) &&
      property.name.text === name,
  )

const variableInitializer = (
  file: ts.SourceFile,
  name: string,
): ts.Expression => {
  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue
    for (const declaration of statement.declarationList.declarations) {
      if (
        ts.isIdentifier(declaration.name) &&
        declaration.name.text === name &&
        declaration.initializer
      ) {
        return declaration.initializer
      }
    }
  }
  throw new Error(`navigation.json: ${name} not found in ${file.fileName}`)
}

const returnedValue = (
  node: ts.Node,
  body: ts.ConciseBody | undefined,
): ts.Expression => {
  if (!body) throw locatedError(node, 'factory has no body')
  if (!ts.isBlock(body)) return body
  const statement = body.statements.find(ts.isReturnStatement)
  if (!statement?.expression) {
    throw locatedError(node, 'factory has no return value')
  }
  return statement.expression
}

const toMessage = (
  value: unknown,
  path: string | undefined,
): NavigationJsonMessage => {
  if (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.defaultMessage === 'string'
  ) {
    return { id: value.id, defaultMessage: value.defaultMessage }
  }
  throw new Error(
    `Navigation item ${
      path ?? '(no path)'
    } has a message without id or string defaultMessage`,
  )
}

export const readNavigationJson = (
  program: ts.Program,
  files: NavigationSourceFiles,
): NavigationJsonItem => {
  const checker = program.getTypeChecker()
  const keyedRoutes = new Set<ts.ObjectLiteralExpression>()

  const sourceFile = (fileName: string): ts.SourceFile => {
    const file = program.getSourceFile(fileName)
    if (!file) {
      throw new Error(
        `navigation.json: source file not in program: ${fileName}`,
      )
    }
    return file
  }

  const symbolOf = (node: ts.Expression): ts.Symbol | undefined => {
    let symbol = checker.getSymbolAtLocation(
      ts.isPropertyAccessExpression(node) ? node.name : node,
    )
    while (symbol && (symbol.flags & ts.SymbolFlags.Alias) !== 0) {
      symbol = checker.getAliasedSymbol(symbol)
    }
    return symbol
  }

  const initializerOf = (
    symbol: ts.Symbol | undefined,
  ): ts.Expression | undefined => {
    const declaration = symbol?.valueDeclaration
    if (
      declaration &&
      (ts.isVariableDeclaration(declaration) ||
        ts.isPropertyAssignment(declaration))
    ) {
      return declaration.initializer
    }
    return undefined
  }

  const followValue = (node: ts.Expression): ts.Expression => {
    const target = unwrap(node)
    if (!ts.isIdentifier(target) && !ts.isPropertyAccessExpression(target)) {
      return target
    }
    const initializer = initializerOf(symbolOf(target))
    return initializer ? followValue(initializer) : target
  }

  const evaluate = (node: ts.Expression): unknown => {
    const target = unwrap(node)
    if (
      ts.isStringLiteral(target) ||
      ts.isNoSubstitutionTemplateLiteral(target)
    ) {
      return target.text
    }
    if (ts.isNumericLiteral(target)) return Number(target.text)
    if (target.kind === ts.SyntaxKind.TrueKeyword) return true
    if (target.kind === ts.SyntaxKind.FalseKeyword) return false
    if (ts.isArrayLiteralExpression(target)) {
      return target.elements.flatMap((element) => {
        if (!ts.isSpreadElement(element)) return [evaluate(element)]
        const spread = evaluate(element.expression)
        if (!Array.isArray(spread)) {
          throw locatedError(element, 'cannot spread a non-array')
        }
        return spread
      })
    }
    if (ts.isObjectLiteralExpression(target)) return evaluateObject(target)
    if (ts.isCallExpression(target)) {
      const [first] = target.arguments
      if (isDefineMessageCall(target) && first) return evaluate(first)
    }
    if (
      ts.isPropertyAccessExpression(target) ||
      ts.isElementAccessExpression(target)
    ) {
      const constant = checker.getConstantValue(target)
      if (constant !== undefined) return constant
    }
    if (ts.isIdentifier(target) || ts.isPropertyAccessExpression(target)) {
      const symbol = symbolOf(target)
      const declaration = symbol?.valueDeclaration
      if (declaration && ts.isEnumMember(declaration)) {
        const constant = checker.getConstantValue(declaration)
        if (constant !== undefined) return constant
      }
      const initializer = initializerOf(symbol)
      if (initializer) return evaluate(initializer)
    }
    const type = checker.getTypeAtLocation(target)
    if (type.isStringLiteral()) return type.value
    throw locatedError(target, `cannot evaluate ${target.getText()}`)
  }

  const evaluateObject = (
    node: ts.ObjectLiteralExpression,
  ): Record<string, unknown> => {
    const result: Record<string, unknown> = {}
    for (const property of node.properties) {
      if (ts.isSpreadAssignment(property)) {
        const spread = evaluate(property.expression)
        if (!isRecord(spread)) {
          throw locatedError(property, 'cannot spread a non-object')
        }
        Object.assign(result, spread)
      } else if (ts.isPropertyAssignment(property)) {
        result[propertyKey(property.name)] = evaluate(property.initializer)
      } else if (ts.isShorthandPropertyAssignment(property)) {
        result[property.name.text] = evaluate(property.name)
      } else {
        throw locatedError(property, 'cannot evaluate property')
      }
    }
    return result
  }

  const objectOf = (node: ts.Expression): ts.ObjectLiteralExpression => {
    const target = followValue(node)
    if (!ts.isObjectLiteralExpression(target)) {
      throw locatedError(target, 'expected an object literal')
    }
    return target
  }

  const factoryResult = (call: ts.CallExpression): ts.Expression => {
    const declaration = symbolOf(unwrap(call.expression))?.valueDeclaration
    if (declaration && ts.isFunctionDeclaration(declaration)) {
      return returnedValue(call, declaration.body)
    }
    if (
      declaration &&
      ts.isVariableDeclaration(declaration) &&
      declaration.initializer
    ) {
      const initializer = unwrap(declaration.initializer)
      if (
        ts.isArrowFunction(initializer) ||
        ts.isFunctionExpression(initializer)
      ) {
        return returnedValue(call, initializer.body)
      }
    }
    throw locatedError(call, 'cannot resolve module factory')
  }

  const membersOf = (
    node: ts.Expression,
    flatten: boolean,
  ): Map<string, ts.ObjectLiteralElementLike> => {
    const members = new Map<string, ts.ObjectLiteralElementLike>()
    const visit = (object: ts.ObjectLiteralExpression): void => {
      for (const property of object.properties) {
        if (!ts.isSpreadAssignment(property)) {
          members.set(propertyKey(property.name), property)
        } else if (flatten) {
          const spread = unwrap(property.expression)
          visit(
            objectOf(
              ts.isCallExpression(spread) ? factoryResult(spread) : spread,
            ),
          )
        }
      }
    }
    visit(objectOf(node))
    return members
  }

  const valueOf = (member: ts.ObjectLiteralElementLike): ts.Expression => {
    if (ts.isPropertyAssignment(member)) return member.initializer
    if (ts.isShorthandPropertyAssignment(member)) return member.name
    throw locatedError(member, 'unsupported property')
  }

  const stringValue = (node: ts.Expression): string => {
    const value = evaluate(node)
    if (typeof value !== 'string') {
      throw locatedError(node, 'expected a string')
    }
    return value
  }

  const booleanValue = (node: ts.Expression): boolean => {
    const value = evaluate(node)
    if (typeof value !== 'boolean') {
      throw locatedError(node, 'expected a boolean')
    }
    return value
  }

  const arrayElements = (node: ts.Expression): ts.Expression[] => {
    const target = followValue(node)
    if (!ts.isArrayLiteralExpression(target)) {
      throw locatedError(target, 'expected an array literal')
    }
    return target.elements.flatMap((element) =>
      ts.isSpreadElement(element)
        ? arrayElements(element.expression)
        : [element],
    )
  }

  const toItem = (node: ts.Expression): NavigationJsonItem => {
    const members = membersOf(node, true)
    const member = (key: string): ts.Expression | undefined => {
      const found = members.get(key)
      return found ? valueOf(found) : undefined
    }

    const pathNode = member('path')
    const path = pathNode ? stringValue(pathNode) : undefined

    const nameNode = member('name')
    if (!nameNode) {
      throw new Error(`Navigation item ${path ?? '(no path)'} has no name`)
    }
    const nameValue = evaluate(nameNode)
    const name =
      typeof nameValue === 'string' ? nameValue : toMessage(nameValue, path)

    const descriptionNode = member('description')
    const description = descriptionNode
      ? toMessage(evaluate(descriptionNode), path)
      : undefined

    const navHideNode = member('navHide')
    const navHide = navHideNode ? booleanValue(navHideNode) : undefined

    const externalNode = member('external')
    const external = externalNode ? booleanValue(externalNode) : undefined

    const childrenNode = member('children')
    const children = childrenNode
      ? arrayElements(childrenNode).map((child) => toItem(child))
      : undefined

    const featureFlags =
      path === undefined ? [] : [...(flagsByPath.get(path) ?? [])].sort()

    return {
      name,
      ...(path !== undefined && { path }),
      ...(description !== undefined && { description }),
      ...(navHide !== undefined && { navHide }),
      ...(external !== undefined && { external }),
      ...(featureFlags.length > 0 && { featureFlags }),
      ...(children !== undefined && { children }),
    }
  }

  const featuresEnum = sourceFile(files.features).statements.find(
    (statement): statement is ts.EnumDeclaration =>
      ts.isEnumDeclaration(statement) && statement.name.text === 'Features',
  )
  if (!featuresEnum) {
    throw new Error(
      `navigation.json: enum Features not found in ${files.features}`,
    )
  }
  const featureValues = new Set<string | number>()
  for (const member of featuresEnum.members) {
    const value = checker.getConstantValue(member)
    if (value !== undefined) featureValues.add(value)
  }

  const flagsByPath = new Map<string, Set<string>>()
  const addFlags = (path: string, flags: string[]): void => {
    if (flags.length === 0) return
    const set = flagsByPath.get(path) ?? new Set<string>()
    flags.forEach((flag) => set.add(flag))
    flagsByPath.set(path, set)
  }

  const visited = new Set<string>()

  const isLibraryDeclaration = (declaration: ts.Declaration): boolean => {
    const file = declaration.getSourceFile()
    return file.isDeclarationFile || file.fileName.includes('/node_modules/')
  }

  const readRoute = (
    node: ts.ObjectLiteralExpression,
    inherited: string[],
    topLevel: boolean,
  ): boolean => {
    const members = membersOf(node, true)
    const pathMember = members.get('path')
    if (!members.has('name') || !pathMember) return false
    const path = evaluate(valueOf(pathMember))
    if (typeof path !== 'string') {
      throw locatedError(pathMember, 'route path is not a string')
    }
    const keyMember = members.get('key')
    const ownFlags: string[] = []
    if (topLevel && keyMember) {
      const key = evaluate(valueOf(keyMember))
      if (typeof key !== 'string') {
        throw locatedError(keyMember, 'route key is not a string')
      }
      ownFlags.push(
        featureValues.has(key) ? key : `isServicePortal${key}PageEnabled`,
      )
    }
    const flags = [...inherited, ...ownFlags]
    addFlags(path, flags)
    if (hasOwnPropertyAssignment(node, 'key')) keyedRoutes.add(node)
    const childrenMember = members.get('children')
    if (childrenMember) walkReference(valueOf(childrenMember), flags, false)
    return true
  }

  const collectRoutes = (
    node: ts.Node,
    inherited: string[],
    topLevel: boolean,
  ): void => {
    if (
      ts.isObjectLiteralExpression(node) &&
      hasOwnPropertyAssignment(node, 'path')
    ) {
      if (readRoute(node, inherited, topLevel)) return
    }
    if (ts.isSpreadElement(node)) {
      walkReference(node.expression, inherited, topLevel)
      return
    }
    if (ts.isArrayLiteralExpression(node)) {
      node.elements.forEach((element) =>
        walkReference(element, inherited, topLevel),
      )
      return
    }
    if (ts.isReturnStatement(node)) {
      if (node.expression) walkReference(node.expression, inherited, topLevel)
      return
    }
    if (ts.isArrowFunction(node) && !ts.isBlock(node.body)) {
      walkReference(node.body, inherited, topLevel)
      return
    }
    ts.forEachChild(node, (child) => {
      collectRoutes(child, inherited, topLevel)
    })
  }

  const walkReference = (
    node: ts.Expression,
    inherited: string[],
    topLevel: boolean,
  ): void => {
    const target = unwrap(node)
    const callee = ts.isCallExpression(target) ? target.expression : target
    if (!ts.isIdentifier(callee) && !ts.isPropertyAccessExpression(callee)) {
      if (!ts.isCallExpression(target))
        collectRoutes(target, inherited, topLevel)
      return
    }
    const symbol = symbolOf(callee)
    const declaration = symbol?.valueDeclaration ?? symbol?.declarations?.[0]
    if (!declaration || isLibraryDeclaration(declaration)) return
    const key = `${declaration.pos}:${
      declaration.getSourceFile().fileName
    }|${inherited.join(',')}|${topLevel}`
    if (visited.has(key)) return
    visited.add(key)
    if (ts.isVariableDeclaration(declaration) && declaration.initializer) {
      walkReference(declaration.initializer, inherited, topLevel)
    } else if (ts.isPropertyAssignment(declaration)) {
      walkReference(declaration.initializer, inherited, topLevel)
    } else if (
      (ts.isFunctionDeclaration(declaration) ||
        ts.isMethodDeclaration(declaration)) &&
      declaration.body
    ) {
      collectRoutes(declaration.body, inherited, topLevel)
    }
  }

  const moduleExpression = (element: ts.Expression): ts.Expression => {
    const target = unwrap(element)
    return ts.isCallExpression(target) ? factoryResult(target) : target
  }

  const walkModuleRoutes = (
    member: ts.ObjectLiteralElementLike,
    flags: string[],
  ): void => {
    if (ts.isMethodDeclaration(member)) {
      collectRoutes(member, flags, true)
      return
    }
    walkReference(valueOf(member), flags, true)
  }

  for (const element of arrayElements(
    variableInitializer(sourceFile(files.modules), 'modules'),
  )) {
    const members = membersOf(moduleExpression(element), true)
    const featureFlagMember = members.get('featureFlag')
    const moduleFlags: string[] = []
    if (featureFlagMember) {
      moduleFlags.push(stringValue(valueOf(featureFlagMember)))
    }
    for (const routesKey of ['routes', 'companyRoutes']) {
      const routesMember = members.get(routesKey)
      if (routesMember) walkModuleRoutes(routesMember, moduleFlags)
    }
  }

  const unreached: string[] = []
  const findUnreached = (node: ts.Node): void => {
    if (
      ts.isObjectLiteralExpression(node) &&
      hasOwnPropertyAssignment(node, 'path') &&
      hasOwnPropertyAssignment(node, 'key') &&
      !keyedRoutes.has(node)
    ) {
      unreached.push(locate(node))
    }
    ts.forEachChild(node, findUnreached)
  }
  for (const file of program.getSourceFiles()) {
    if (!file.isDeclarationFile && files.moduleSources.test(file.fileName)) {
      findUnreached(file)
    }
  }
  if (unreached.length > 0) {
    throw new Error(
      `navigation.json: routes with a key that navigation.json can't reach (gate pages as described in libs/portals/my-pages/AGENTS.md): ${unreached.join(
        ', ',
      )}`,
    )
  }

  return toItem(
    variableInitializer(sourceFile(files.masterNavigation), 'MAIN_NAVIGATION'),
  )
}
