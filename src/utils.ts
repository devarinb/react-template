import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { PackageManager } from './types.js'

const INVALID_NAME = /[<>:"/\\|?*\x00-\x1F]/
const NPM_NAME = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/

export function validateProjectName(name: string): string | undefined {
  const trimmed = name.trim()
  if (!trimmed) return 'Project name is required'
  if (trimmed === '..') return 'Invalid project name'
  if (trimmed === '.') return undefined
  if (INVALID_NAME.test(trimmed)) return 'Project name contains invalid characters'
  if (trimmed.startsWith('.') || trimmed.startsWith('_')) {
    return 'Project name cannot start with . or _'
  }
  // Allow directory paths like ./foo, but package name must still be valid
  const base = trimmed.replace(/\\/g, '/').split('/').pop() ?? trimmed
  if (!NPM_NAME.test(base.toLowerCase())) {
    return 'Use a valid npm package name (lowercase, no spaces)'
  }
  return undefined
}

export function resolveTargetDir(projectName: string): string {
  return resolve(process.cwd(), projectName)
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

export function printHelp(): void {
  console.log(`
Usage: create-vite-reactstack [project-name] [options]

Options:
  -y, --yes      Use default options (skip all prompts)
  -h, --help     Show this help message
  -v, --version  Show version number

Examples:
  npx create-vite-reactstack
  npx create-vite-reactstack my-app
  npx create-vite-reactstack my-app --yes
`)
}
