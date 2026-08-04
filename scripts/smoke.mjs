import { mkdirSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { scaffoldProject } from '../dist/scaffold.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(process.argv[2] ?? resolve(__dirname, '..', '.smoke'))

rmSync(root, { recursive: true, force: true })
mkdirSync(root, { recursive: true })

const matrices = [
  {
    projectName: 'swc-full',
    targetDir: resolve(root, 'swc-full'),
    reactCompiler: false,
    tailwind: true,
    icons: 'lucide',
    shadcn: true,
    router: false,
    query: false,
    linter: 'biome',
    git: false,
    packageManager: 'pnpm',
  },
  {
    projectName: 'compiler-router-query',
    targetDir: resolve(root, 'compiler-router-query'),
    reactCompiler: true,
    tailwind: true,
    icons: 'phosphor',
    shadcn: true,
    router: true,
    query: true,
    linter: 'eslint',
    git: false,
    packageManager: 'npm',
  },
]

for (const options of matrices) {
  scaffoldProject(options)
  const pkg = JSON.parse(
    readFileSync(resolve(options.targetDir, 'package.json'), 'utf8'),
  )
  const hasUtils = existsSync(resolve(options.targetDir, 'src/lib/utils.ts'))
  console.log('OK', options.projectName, {
    deps: Object.keys(pkg.dependencies),
    hasUtils,
    linter: options.linter,
    compiler: options.reactCompiler,
  })
}

console.log('Smoke scaffold complete →', root)
