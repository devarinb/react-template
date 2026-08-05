import { execSync } from 'node:child_process'

export type GitInitResult =
  | 'initialized'
  | 'skipped-existing'
  | 'skipped-unavailable'
  | 'failed'

const COMMIT_MESSAGE = 'Initial commit from create-vite-reactstack'

function isInsideGitRepo(cwd: string): boolean {
  try {
    const out = execSync('git rev-parse --is-inside-work-tree', {
      cwd,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    return out.toString().trim() === 'true'
  } catch {
    return false
  }
}

export function initGitRepo(cwd: string): GitInitResult {
  try {
    execSync('git --version', { stdio: 'ignore' })
  } catch {
    return 'skipped-unavailable'
  }

  // Don't create a nested repo when scaffolding inside an existing one
  // (e.g. `create-vite-reactstack .` inside a monorepo).
  if (isInsideGitRepo(cwd)) return 'skipped-existing'

  try {
    execSync('git init', { cwd, stdio: 'ignore' })
    execSync('git add -A', { cwd, stdio: 'ignore' })
    try {
      execSync(`git commit -m "${COMMIT_MESSAGE}"`, { cwd, stdio: 'ignore' })
    } catch {
      // No git identity configured — retry with a throwaway identity so the
      // initial commit still lands.
      execSync(
        `git -c user.name="create-vite-reactstack" -c user.email="create-vite-reactstack@scaffold.local" commit -m "${COMMIT_MESSAGE}"`,
        { cwd, stdio: 'ignore' },
      )
    }
    return 'initialized'
  } catch {
    return 'failed'
  }
}
