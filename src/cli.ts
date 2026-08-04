import * as p from '@clack/prompts'
import pc from 'picocolors'
import { existsSync, readdirSync, rmSync } from 'node:fs'
import { basename } from 'node:path'
import { initGitRepo } from './git.js'
import { installCommand, installDependencies, runCommand } from './install.js'
import { scaffoldProject } from './scaffold.js'
import type { IconLibrary, Linter, PackageManager, ScaffoldOptions } from './types.js'
import {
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

async function askText(
  opts: Parameters<typeof p.text>[0],
): Promise<string> {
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

export async function runCli(argv: string[] = process.argv.slice(2)) {
  const flags = new Set(argv.filter((a) => a.startsWith('-')))
  const argName = argv.find((a) => !a.startsWith('-'))

  if (flags.has('--help') || flags.has('-h')) {
    printHelp()
    return
  }

  if (flags.has('--version') || flags.has('-v')) {
    console.log(getVersion())
    return
  }

  const useDefaults = flags.has('--yes') || flags.has('-y')

  console.clear()
  p.intro(pc.bgCyan(pc.black(' create-vite-reactstack ')))

  const projectName = useDefaults
    ? (argName ?? 'my-app')
    : await askText({
        message: 'Project name',
        placeholder: 'my-app',
        initialValue: argName ?? 'my-app',
        validate: (value) => validateProjectName(value || ''),
      })

  const targetDir = resolveTargetDir(projectName)

  if (existsSync(targetDir) && readdirSync(targetDir).length > 0) {
    if (useDefaults) {
      p.cancel(`Target directory is not empty: ${targetDir}`)
      process.exit(1)
    }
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

  const reactCompiler = useDefaults
    ? false
    : await askConfirm({
        message: 'Use React Compiler?',
        initialValue: false,
      })

  const tailwind = useDefaults
    ? true
    : await askConfirm({
        message: 'Use Tailwind CSS?',
        initialValue: true,
      })

  const icons: IconLibrary = useDefaults
    ? 'lucide'
    : await askSelect<IconLibrary>({
        message: 'Which icon library?',
        options: [
          { value: 'none', label: 'None' },
          { value: 'lucide', label: 'Lucide' },
          { value: 'phosphor', label: 'Phosphor' },
          { value: 'heroicons', label: 'Heroicons' },
        ],
        initialValue: 'lucide',
      })

  let shadcn = false
  if (tailwind) {
    shadcn = useDefaults
      ? true
      : await askConfirm({
          message: 'Use shadcn/ui?',
          initialValue: true,
        })
  }

  const router = useDefaults
    ? false
    : await askConfirm({
        message: 'Add React Router?',
        initialValue: false,
      })

  const query = useDefaults
    ? false
    : await askConfirm({
        message: 'Add TanStack Query?',
        initialValue: false,
      })

  const linter: Linter = useDefaults
    ? 'biome'
    : await askSelect<Linter>({
        message: 'Which linter?',
        options: [
          { value: 'biome', label: 'Biome' },
          { value: 'eslint', label: 'ESLint' },
          { value: 'oxlint', label: 'Oxlint' },
        ],
        initialValue: 'biome',
      })

  if (linter === 'eslint') {
    p.log.warn(
      pc.yellow(
        'typescript-eslint does not support TypeScript 7 yet — using TypeScript ~6.0 instead.',
      ),
    )
  }

  const git = useDefaults
    ? true
    : await askConfirm({
        message: 'Initialize a git repository?',
        initialValue: true,
      })

  let packageManager: PackageManager
  if (useDefaults) {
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

  const options: ScaffoldOptions = {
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
  }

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

  if (git) {
    s.start('Initializing git repository')
    const ok = initGitRepo(targetDir)
    s.stop(
      ok
        ? 'Git repository initialized'
        : 'Skipped git init (git unavailable or failed)',
    )
  }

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

  const next: string[] = []
  if (projectName !== '.') {
    next.push(`cd ${basename(targetDir)}`)
  }
  next.push(runCommand(packageManager, 'dev'))

  p.note(next.map((line) => pc.cyan(line)).join('\n'), 'Next steps')
  p.outro(pc.green('Done! Happy hacking.'))
}
