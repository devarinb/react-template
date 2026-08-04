import { spawn } from 'node:child_process'
import type { PackageManager } from './types.js'

function spawnInstall(command: string, args: string[], cwd: string) {
  // Avoid shell:true (Node DEP0190). On Windows, run via cmd.exe so .cmd shims work.
  if (process.platform === 'win32') {
    return spawn(
      process.env.ComSpec ?? 'cmd.exe',
      ['/d', '/s', '/c', command, ...args],
      {
        cwd,
        stdio: 'inherit',
        windowsVerbatimArguments: true,
      },
    )
  }

  return spawn(command, args, {
    cwd,
    stdio: 'inherit',
  })
}

export function installDependencies(
  cwd: string,
  packageManager: PackageManager,
): Promise<void> {
  const args = packageManager === 'yarn' ? [] : ['install']

  const command =
    packageManager === 'npm'
      ? 'npm'
      : packageManager === 'pnpm'
        ? 'pnpm'
        : packageManager === 'yarn'
          ? 'yarn'
          : 'bun'

  return new Promise((resolve, reject) => {
    const child = spawnInstall(command, args, cwd)

    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`${command} exited with code ${code}`))
    })
  })
}

export function installCommand(packageManager: PackageManager): string {
  switch (packageManager) {
    case 'yarn':
      return 'yarn'
    case 'pnpm':
      return 'pnpm install'
    case 'bun':
      return 'bun install'
    default:
      return 'npm install'
  }
}

export function runCommand(packageManager: PackageManager, script: string): string {
  switch (packageManager) {
    case 'yarn':
      return `yarn ${script}`
    case 'pnpm':
      return `pnpm ${script}`
    case 'bun':
      return `bun run ${script}`
    default:
      return `npm run ${script}`
  }
}
