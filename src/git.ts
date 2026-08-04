import { execSync } from 'node:child_process'

export function initGitRepo(cwd: string): boolean {
  try {
    execSync('git --version', { stdio: 'ignore' })
  } catch {
    return false
  }

  try {
    execSync('git init', { cwd, stdio: 'ignore' })
    execSync('git add -A', { cwd, stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
