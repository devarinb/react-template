import type { IconLibrary, Linter, PackageManager, ScaffoldOptions } from './types.js'

export type FlagOptions = Partial<
  Pick<
    ScaffoldOptions,
    | 'reactCompiler'
    | 'tailwind'
    | 'shadcn'
    | 'router'
    | 'query'
    | 'linter'
    | 'icons'
    | 'git'
    | 'packageManager'
  >
>

export interface ParsedArgs {
  projectName?: string
  help: boolean
  version: boolean
  yes: boolean
  skipInstall: boolean
  /** True when at least one scaffold option flag (--compiler, --linter, ...) was passed. */
  hasOptionFlags: boolean
  options: FlagOptions
  unknown: string[]
}

const LINTERS: readonly Linter[] = ['biome', 'eslint', 'oxlint']
const ICON_LIBRARIES: readonly IconLibrary[] = [
  'none',
  'lucide',
  'phosphor',
  'heroicons',
]
const PACKAGE_MANAGERS: readonly PackageManager[] = ['npm', 'pnpm', 'yarn', 'bun']

function invalidValue(
  flag: string,
  value: string,
  allowed: readonly string[],
): Error {
  return new Error(
    `Invalid value "${value}" for ${flag}. Allowed values: ${allowed.join(', ')}`,
  )
}

export function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = {
    help: false,
    version: false,
    yes: false,
    skipInstall: false,
    hasOptionFlags: false,
    options: {},
    unknown: [],
  }

  for (let i = 0; i < argv.length; i++) {
    let arg = argv[i]!

    if (!arg.startsWith('-')) {
      if (parsed.projectName === undefined) parsed.projectName = arg
      else parsed.unknown.push(arg)
      continue
    }

    let inline: string | undefined
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=')
      if (eq !== -1) {
        inline = arg.slice(eq + 1)
        arg = arg.slice(0, eq)
      }
    }

    const value = (flag: string): string => {
      if (inline !== undefined) return inline
      const next = argv[++i]
      if (next === undefined) throw new Error(`Missing value for ${flag}`)
      return next
    }

    switch (arg) {
      case '-h':
      case '--help':
        parsed.help = true
        break
      case '-v':
      case '--version':
        parsed.version = true
        break
      case '-y':
      case '--yes':
        parsed.yes = true
        break
      case '--skip-install':
        parsed.skipInstall = true
        break
      case '--compiler':
        parsed.options.reactCompiler = true
        break
      case '--no-compiler':
        parsed.options.reactCompiler = false
        break
      case '--tailwind':
        parsed.options.tailwind = true
        break
      case '--no-tailwind':
        parsed.options.tailwind = false
        break
      case '--shadcn':
        parsed.options.shadcn = true
        break
      case '--no-shadcn':
        parsed.options.shadcn = false
        break
      case '--router':
        parsed.options.router = true
        break
      case '--no-router':
        parsed.options.router = false
        break
      case '--query':
        parsed.options.query = true
        break
      case '--no-query':
        parsed.options.query = false
        break
      case '--git':
        parsed.options.git = true
        break
      case '--no-git':
        parsed.options.git = false
        break
      case '--linter': {
        const v = value('--linter')
        if (!LINTERS.includes(v as Linter)) throw invalidValue('--linter', v, LINTERS)
        parsed.options.linter = v as Linter
        break
      }
      case '--icons': {
        const v = value('--icons')
        if (!ICON_LIBRARIES.includes(v as IconLibrary)) {
          throw invalidValue('--icons', v, ICON_LIBRARIES)
        }
        parsed.options.icons = v as IconLibrary
        break
      }
      case '--pm':
      case '--package-manager': {
        const v = value(arg)
        if (!PACKAGE_MANAGERS.includes(v as PackageManager)) {
          throw invalidValue(arg, v, PACKAGE_MANAGERS)
        }
        parsed.options.packageManager = v as PackageManager
        break
      }
      default:
        parsed.unknown.push(inline !== undefined ? `${arg}=${inline}` : arg)
    }
  }

  parsed.hasOptionFlags = Object.keys(parsed.options).length > 0
  return parsed
}
