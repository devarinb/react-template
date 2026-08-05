import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import pc from 'picocolors'
import type { PackageManager } from './types.js'

const INVALID_NAME = /[<>:"/\\|?*\x00-\x1F]/
const NPM_NAME = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/

export function validateProjectName(name: string): string | undefined {
  const trimmed = name.trim()
  if (!trimmed) return 'Project name is required'
  if (trimmed === '.') return undefined
  if (trimmed === '..') return 'Invalid project name'

  // Allow relative directory paths like `apps/web`, but reject absolute
  // paths, UNC paths and parent-directory traversal.
  const normalized = trimmed.replace(/\\/g, '/')
  if (
    /^[a-zA-Z]:/.test(trimmed) ||
    normalized.startsWith('/') ||
    normalized.includes('../') ||
    normalized.endsWith('/..')
  ) {
    return 'Project name must be a relative path'
  }

  const segments = normalized.split('/').filter(Boolean)
  if (segments.length === 0) return 'Invalid project name'

  for (const segment of segments) {
    if (segment === '.') continue
    if (segment === '..') return 'Invalid project name'
    if (INVALID_NAME.test(segment)) {
      return 'Project name contains invalid characters'
    }
    if (segment.startsWith('.') || segment.startsWith('_')) {
      return 'Project name cannot start with . or _'
    }
  }

  // The final segment becomes the package name and must be npm-valid
  const base = segments[segments.length - 1] ?? trimmed
  if (!NPM_NAME.test(base.toLowerCase())) {
    return 'Use a valid npm package name (lowercase, no spaces)'
  }
  return undefined
}

export function resolveTargetDir(projectName: string): string {
  return resolve(process.cwd(), projectName)
}

/**
 * Build the `cd` line for the "Next steps" note. Uses the path relative to
 * the current directory (so path-style names like `apps/web` work) and
 * quotes it when it contains spaces or shell-special characters.
 */
export function cdHint(targetDir: string): string {
  const rel = relative(process.cwd(), targetDir)
  if (rel === '' || rel === '.') return 'cd .'
  return /^[A-Za-z0-9_\-./\\@]+$/.test(rel) ? `cd ${rel}` : `cd "${rel}"`
}

export function getPackageName(projectName: string): string {
  if (projectName === '.') {
    return basename(resolve(process.cwd())).toLowerCase()
  }
  const base = projectName.replace(/\\/g, '/').split('/').pop() ?? projectName
  return base.toLowerCase()
}

export function getTemplatesDir(): string {
  // dist/index.js → ../templates
  const here = dirname(fileURLToPath(import.meta.url))
  const candidates = [
    join(here, '..', 'templates'),
    join(here, 'templates'),
  ]
  for (const dir of candidates) {
    if (existsSync(dir)) return dir
  }
  throw new Error('Could not find templates directory')
}

function commandExists(cmd: string): boolean {
  try {
    execSync(
      process.platform === 'win32' ? `where ${cmd}` : `command -v ${cmd}`,
      { stdio: 'ignore' },
    )
    return true
  } catch {
    return false
  }
}

const AGENTS: PackageManager[] = ['pnpm', 'bun', 'yarn', 'npm']

export function detectPackageManagers(): PackageManager[] {
  return AGENTS.filter((pm) => commandExists(pm))
}

export function detectPreferredPackageManager(): PackageManager {
  const ua = process.env.npm_config_user_agent ?? ''
  if (ua.startsWith('pnpm')) return 'pnpm'
  if (ua.startsWith('yarn')) return 'yarn'
  if (ua.startsWith('bun')) return 'bun'
  if (ua.startsWith('npm')) return 'npm'

  const available = detectPackageManagers()
  return available[0] ?? 'npm'
}

export function getVersion(): string {
  const here = dirname(fileURLToPath(import.meta.url))
  const pkgPath = join(here, '..', 'package.json')
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
  return pkg.version
}

export function checkNodeVersion(): void {
  const [major = 0, minor = 0] = process.versions.node.split('.').map(Number)
  // engines: ^20.19.0 || >=22.12.0
  const supported =
    major > 22 || (major === 22 && minor >= 12) || (major === 20 && minor >= 19)
  if (!supported) {
    console.error(
      pc.red(
        `create-vite-reactstack requires Node ^20.19.0 or >=22.12.0 (running ${process.version}). Please upgrade Node.`,
      ),
    )
    process.exit(1)
  }
}

export function printHelp(): void {
  console.log(`
Usage: create-vite-reactstack [project-name] [options]

Pass "." as the project name to scaffold into the current directory
without deleting anything.

Options:
  -y, --yes              Use defaults for every option not set by a flag
                         (skips all prompts)
      --compiler         Enable React Compiler            (--no-compiler)
      --tailwind         Enable Tailwind CSS v4           (--no-tailwind)
      --shadcn           Enable shadcn/ui (needs Tailwind) (--no-shadcn)
      --router           Add React Router                 (--no-router)
      --query            Add TanStack Query               (--no-query)
      --linter <name>    biome | eslint | oxlint
      --icons <name>     none | lucide | phosphor | heroicons
      --git              Initialize a git repository      (--no-git)
      --pm <name>        npm | pnpm | yarn | bun
      --package-manager  Alias for --pm
      --skip-install     Skip installing dependencies
  -h, --help             Show this help message
  -v, --version          Show version number

Non-interactive mode: passing any scaffold option flag (--compiler, --tailwind,
--shadcn, --router, --query, --linter, --icons, --git, --pm) skips ALL prompts —
flags win and every unset option uses its default. Run without option flags for
the interactive prompts.

Examples:
  npx create-vite-reactstack
  npx create-vite-reactstack my-app
  npx create-vite-reactstack my-app --yes
  npx create-vite-reactstack my-app --compiler --linter eslint --no-git
  npx create-vite-reactstack my-app --yes --no-tailwind --skip-install
`)
}
