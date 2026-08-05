import * as p from '@clack/prompts'
import pc from 'picocolors'
import { existsSync, readdirSync, rmSync } from 'node:fs'
import { basename } from 'node:path'
import { parseArgs, type ParsedArgs } from './flags.js'
import { initGitRepo, type GitInitResult } from './git.js'
import { installCommand, installDependencies, runCommand } from './install.js'
import { scaffoldProject } from './scaffold.js'
import type {
  IconLibrary,
  Linter,
  PackageManager,
  ScaffoldOptions,
} from './types.js'
import {
  cdHint,
  detectPackageManagers,
  detectPreferredPackageManager,
  getVersion,
  printHelp,
  resolveTargetDir,
  validateProjectName,
} from './utils.js'

function handleCancel(value: unknown): void {
  if (p.isCancel(value)) {
    p.cancel('Scaffold cancelled.')
    process.exit(0)
  }
}

async function askText(opts: Parameters<typeof p.text>[0]): Promise<string> {
  const value = await p.text(opts)
  handleCancel(value)
  return value as string
}

async function askConfirm(
  opts: Parameters<typeof p.confirm>[0],
): Promise<boolean> {
  const value = await p.confirm(opts)
  handleCancel(value)
  return value as boolean
}

async function askSelect<T extends string>(
  opts: Parameters<typeof p.select>[0],
): Promise<T> {
  const value = await p.select(opts)
  handleCancel(value)
  return value as T
}

/**
 * Resolution order: explicit CLI flag > --yes default > interactive prompt.
 */
async function pickOrAsk<T>(
  flag: T | undefined,
  useDefaults: boolean,
  defaultValue: T,
  ask: () => Promise<T>,
): Promise<T> {
  if (flag !== undefined) return flag
  if (useDefaults) return defaultValue
  return ask()
}

export interface CollectedOptions {
  options: ScaffoldOptions
  skipInstall: boolean
}

export async function collectOptions(
  parsed: ParsedArgs,
): Promise<CollectedOptions> {
  const flags = parsed.options
  // Passing any scaffold option flag implies non-interactive mode:
  // explicit flags win, everything else falls back to defaults (like --yes).
  const useDefaults = parsed.yes || parsed.hasOptionFlags

  // A project name given on the command line is never re-asked.
  const projectName =
    parsed.projectName ??
    (useDefaults
      ? 'my-app'
      : await askText({
          message: 'Project name',
          placeholder: 'my-app',
          initialValue: 'my-app',
          validate: (value) => validateProjectName(value || ''),
        }))

  // Validate on every path — the --yes path used to skip this.
  const nameError = validateProjectName(projectName)
  if (nameError) {
    p.cancel(nameError)
    process.exit(1)
  }

  const targetDir = resolveTargetDir(projectName)
  const targetNotEmpty =
    existsSync(targetDir) && readdirSync(targetDir).length > 0

  if (targetNotEmpty) {
    if (projectName === '.') {
      // Scaffold in place: never delete anything.
      p.log.info(
        'Scaffolding into the current directory — nothing will be deleted, scaffolded files will be added or overwritten.',
      )
    } else if (useDefaults) {
      p.cancel(`Target directory is not empty: ${targetDir}`)
      process.exit(1)
    } else {
      const overwrite = await askConfirm({
        message: `Directory "${basename(targetDir)}" is not empty. Remove existing files and continue?`,
        initialValue: false,
      })
      if (!overwrite) {
        p.cancel('Scaffold cancelled.')
        process.exit(0)
      }
      rmSync(targetDir, { recursive: true, force: true })
    }
  }

  if (!useDefaults) {
    const language = await askSelect<'typescript' | 'javascript'>({
      message: 'What do you want to use?',
      options: [
        { value: 'typescript', label: 'TypeScript' },
        { value: 'javascript', label: 'JavaScript' },
      ],
      initialValue: 'typescript',
    })

    if (language === 'javascript') {
      p.log.warn(
        pc.yellow("I'm gonna pretend you didn't say that — using TypeScript."),
      )
    }
  }

  const reactCompiler = await pickOrAsk(
    flags.reactCompiler,
    useDefaults,
    false,
    () => askConfirm({ message: 'Use React Compiler?', initialValue: false }),
  )

  const tailwind = await pickOrAsk(flags.tailwind, useDefaults, true, () =>
    askConfirm({ message: 'Use Tailwind CSS?', initialValue: true }),
  )

  const icons: IconLibrary = await pickOrAsk(
    flags.icons,
    useDefaults,
    'lucide',
    () =>
      askSelect<IconLibrary>({
        message: 'Which icon library?',
        options: [
          { value: 'none', label: 'None' },
          { value: 'lucide', label: 'Lucide' },
          { value: 'phosphor', label: 'Phosphor' },
          { value: 'heroicons', label: 'Heroicons' },
        ],
        initialValue: 'lucide',
      }),
  )

  let shadcn = false
  if (tailwind) {
    shadcn = await pickOrAsk(flags.shadcn, useDefaults, true, () =>
      askConfirm({ message: 'Use shadcn/ui?', initialValue: true }),
    )
  } else if (flags.shadcn) {
    p.log.warn(
      pc.yellow('shadcn/ui requires Tailwind CSS — skipping shadcn/ui.'),
    )
  }

  const router = await pickOrAsk(flags.router, useDefaults, false, () =>
    askConfirm({ message: 'Add React Router?', initialValue: false }),
  )

  const query = await pickOrAsk(flags.query, useDefaults, false, () =>
    askConfirm({ message: 'Add TanStack Query?', initialValue: false }),
  )

  const linter: Linter = await pickOrAsk(
    flags.linter,
    useDefaults,
    'biome',
    () =>
      askSelect<Linter>({
        message: 'Which linter?',
        options: [
          { value: 'biome', label: 'Biome' },
          { value: 'eslint', label: 'ESLint' },
          { value: 'oxlint', label: 'Oxlint' },
        ],
        initialValue: 'biome',
      }),
  )

  if (linter === 'eslint') {
    p.log.warn(
      pc.yellow(
        'typescript-eslint does not support TypeScript 7 yet — using TypeScript ~6.0 instead.',
      ),
    )
  }

  const git = await pickOrAsk(flags.git, useDefaults, true, () =>
    askConfirm({ message: 'Initialize a git repository?', initialValue: true }),
  )

  let packageManager: PackageManager
  if (flags.packageManager) {
    packageManager = flags.packageManager
  } else if (useDefaults) {
    packageManager = detectPreferredPackageManager()
  } else {
    const available = detectPackageManagers()
    const preferred = detectPreferredPackageManager()
    const pmOptions = (
      available.length > 0 ? available : (['npm'] as PackageManager[])
    ).map((pm) => ({
      value: pm,
      label: pm,
      hint: pm === preferred ? 'detected' : undefined,
    }))

    packageManager = await askSelect<PackageManager>({
      message: 'Install with',
      options: pmOptions,
      initialValue: available.includes(preferred)
        ? preferred
        : pmOptions[0]!.value,
    })
  }

  return {
    options: {
      projectName,
      targetDir,
      reactCompiler,
      tailwind,
      icons,
      shadcn,
      router,
      query,
      linter,
      git,
      packageManager,
    },
    skipInstall: parsed.skipInstall,
  }
}

export async function execute({
  options,
  skipInstall,
}: CollectedOptions): Promise<void> {
  const { targetDir, packageManager } = options

  const s = p.spinner()
  s.start('Scaffolding project')
  try {
    scaffoldProject(options)
    s.stop('Project scaffolded')
  } catch (error) {
    s.stop('Scaffold failed')
    p.cancel(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }

  if (options.git) {
    s.start('Initializing git repository')
    const result: GitInitResult = initGitRepo(targetDir)
    const message =
      result === 'initialized'
        ? 'Git repository initialized (initial commit created)'
        : result === 'skipped-existing'
          ? 'Skipped git init (already inside a git repository)'
          : result === 'skipped-unavailable'
            ? 'Skipped git init (git not found)'
            : 'Skipped git init (git failed)'
    s.stop(message)
  }

  if (skipInstall) {
    p.log.message(
      `Skipped dependency install. Run ${pc.cyan(installCommand(packageManager))} when you're ready.`,
    )
  } else {
    s.start(`Installing dependencies with ${packageManager}`)
    try {
      await installDependencies(targetDir, packageManager)
      s.stop(`Installed with ${packageManager}`)
    } catch (error) {
      s.stop('Install failed')
      p.log.error(error instanceof Error ? error.message : String(error))
      p.log.message(
        `You can install manually later with: ${pc.cyan(installCommand(packageManager))}`,
      )
    }
  }

  const next: string[] = []
  if (options.projectName !== '.') {
    next.push(cdHint(targetDir))
  }
  if (skipInstall) next.push(installCommand(packageManager))
  next.push(runCommand(packageManager, 'dev'))

  p.note(next.map((line) => pc.cyan(line)).join('\n'), 'Next steps')
  p.outro(pc.green('Done! Happy hacking.'))
}

export async function runCli(argv: string[] = process.argv.slice(2)) {
  let parsed: ParsedArgs
  try {
    parsed = parseArgs(argv)
  } catch (error) {
    console.error(pc.red(error instanceof Error ? error.message : String(error)))
    process.exit(1)
  }

  if (parsed.help) {
    printHelp()
    return
  }

  if (parsed.version) {
    console.log(getVersion())
    return
  }

  console.clear()
  p.intro(pc.bgCyan(pc.black(' create-vite-reactstack ')))

  if (parsed.unknown.length > 0) {
    p.log.warn(`Unknown option(s) ignored: ${parsed.unknown.join(', ')}`)
  }

  const collected = await collectOptions(parsed)
  await execute(collected)
}


