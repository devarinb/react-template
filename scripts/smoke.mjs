import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { scaffoldProject } from '../dist/scaffold.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const full = args.includes('--full') || process.env.SMOKE_FULL === '1'
const positional = args.filter((a) => !a.startsWith('-'))
const root = resolve(positional[0] ?? resolve(__dirname, '..', '.smoke'))

rmSync(root, { recursive: true, force: true })
mkdirSync(root, { recursive: true })

const failures = []
function check(cond, label) {
  if (!cond) {
    failures.push(label)
    console.error('  FAIL', label)
  }
}

const ICON_DEPS = {
  lucide: 'lucide-react',
  phosphor: '@phosphor-icons/react',
  heroicons: '@heroicons/react',
}

function assertScaffold(dir, options) {
  const name = options.projectName
  const read = (rel) => readFileSync(join(dir, rel), 'utf8')
  const exists = (rel) => existsSync(join(dir, rel))
  const pkg = JSON.parse(read('package.json'))
  const viteConfig = read('vite.config.ts')
  const mainTsx = read(join('src', 'main.tsx'))

  const expectedName =
    name === '.' ? basename(process.cwd()).toLowerCase() : name.toLowerCase()
  check(pkg.name === expectedName, `${name}: package.json name is "${expectedName}"`)

  // Regression: npm strips .gitignore when publishing, so the template ships _gitignore.
  check(exists('.gitignore'), `${name}: .gitignore exists`)
  check(!exists('_gitignore'), `${name}: _gitignore was renamed to .gitignore`)
  check(exists('index.html'), `${name}: index.html exists`)
  check(exists('tsconfig.json'), `${name}: tsconfig.json exists`)
  check(exists(join('src', 'index.css')), `${name}: src/index.css exists`)

  if (options.tailwind) {
    check(Boolean(pkg.dependencies.tailwindcss), `${name}: tailwindcss dependency`)
    check(
      viteConfig.includes('@tailwindcss/vite'),
      `${name}: vite.config uses @tailwindcss/vite`,
    )
  } else {
    check(!pkg.dependencies.tailwindcss, `${name}: no tailwindcss dependency`)
    check(
      !read(join('src', 'index.css')).includes('tailwindcss'),
      `${name}: index.css has no tailwind import`,
    )
    check(
      read(join('src', 'index.css')).includes('.stack-main'),
      `${name}: index.css styles the stack page without tailwind`,
    )
    check(
      read(join('src', 'App.tsx')).includes('className="stack-main"'),
      `${name}: App.tsx uses the plain CSS classes`,
    )
  }

  if (options.shadcn) {
    check(options.tailwind === true, `${name}: shadcn implies tailwind`)
    check(exists('components.json'), `${name}: components.json exists`)
    check(exists(join('src', 'lib', 'utils.ts')), `${name}: src/lib/utils.ts exists`)
    check(Boolean(pkg.dependencies.clsx), `${name}: clsx dependency`)
  } else {
    check(!exists('components.json'), `${name}: no components.json`)
  }

  for (const [icon, dep] of Object.entries(ICON_DEPS)) {
    const expected = options.icons === icon
    check(
      Boolean(pkg.dependencies[dep]) === expected,
      `${name}: icon dep ${dep} ${expected ? 'present' : 'absent'}`,
    )
  }

  check(
    Boolean(pkg.dependencies['react-router']) === options.router,
    `${name}: react-router dependency`,
  )
  check(
    mainTsx.includes('BrowserRouter') === options.router,
    `${name}: BrowserRouter wiring`,
  )
  check(
    Boolean(pkg.dependencies['@tanstack/react-query']) === options.query,
    `${name}: react-query dependency`,
  )
  check(
    mainTsx.includes('QueryClientProvider') === options.query,
    `${name}: QueryClientProvider wiring`,
  )

  if (options.reactCompiler) {
    check(
      Boolean(pkg.devDependencies['babel-plugin-react-compiler']),
      `${name}: babel-plugin-react-compiler dependency`,
    )
    check(
      viteConfig.includes('reactCompilerPreset'),
      `${name}: vite.config wires reactCompilerPreset`,
    )
    check(
      viteConfig.includes('await babel(') &&
        viteConfig.includes('defineConfig(async'),
      `${name}: vite.config awaits the async babel plugin`,
    )
  } else {
    check(
      !pkg.devDependencies['babel-plugin-react-compiler'],
      `${name}: no react compiler dependency`,
    )
  }

  if (options.linter === 'biome') {
    check(exists('biome.json'), `${name}: biome.json exists`)
    check(pkg.scripts.lint.startsWith('biome'), `${name}: biome lint script`)
  } else if (options.linter === 'eslint') {
    check(exists('eslint.config.js'), `${name}: eslint.config.js exists`)
    check(
      pkg.devDependencies.typescript === '~6.0.0',
      `${name}: eslint combo pins TypeScript ~6`,
    )
  } else {
    check(exists('.oxlintrc.json'), `${name}: .oxlintrc.json exists`)
    check(pkg.scripts.lint.startsWith('oxlint'), `${name}: oxlint lint script`)
  }

  if (options.packageManager === 'pnpm') {
    check(
      exists('pnpm-workspace.yaml') &&
        read('pnpm-workspace.yaml').includes('allowBuilds'),
      `${name}: pnpm-workspace.yaml allowBuilds`,
    )
  }
}

const matrices = [
  {
    projectName: 'react-full',
    e2e: true,
    options: {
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
  },
  {
    projectName: 'compiler-router-query',
    e2e: true,
    options: {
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
  },
  {
    projectName: 'bare-oxlint',
    options: {
      reactCompiler: false,
      tailwind: false,
      icons: 'none',
      shadcn: false,
      router: false,
      query: false,
      linter: 'oxlint',
      git: false,
      packageManager: 'npm',
    },
  },
  {
    projectName: 'tailwind-no-shadcn',
    options: {
      reactCompiler: false,
      tailwind: true,
      icons: 'heroicons',
      shadcn: false,
      router: false,
      query: true,
      linter: 'biome',
      git: false,
      packageManager: 'yarn',
    },
  },
]

for (const entry of matrices) {
  const options = {
    projectName: entry.projectName,
    targetDir: resolve(root, entry.projectName),
    ...entry.options,
  }
  scaffoldProject(options)
  assertScaffold(options.targetDir, options)
  console.log('OK', entry.projectName)
}

// Scaffolding into an existing directory with projectName "." must merge,
// never delete.
const inPlaceDir = resolve(root, 'in-place')
mkdirSync(inPlaceDir, { recursive: true })
writeFileSync(join(inPlaceDir, 'keep-me.txt'), 'sentinel')
scaffoldProject({
  projectName: '.',
  targetDir: inPlaceDir,
  reactCompiler: false,
  tailwind: true,
  icons: 'lucide',
  shadcn: false,
  router: false,
  query: false,
  linter: 'biome',
  git: false,
  packageManager: 'npm',
})
check(existsSync(join(inPlaceDir, 'keep-me.txt')), 'in-place: existing files are kept')
check(existsSync(join(inPlaceDir, 'package.json')), 'in-place: scaffold files are written')
check(existsSync(join(inPlaceDir, '.gitignore')), 'in-place: .gitignore exists')
console.log('OK in-place')

function runCapture(cmd, cmdArgs, cwd) {
  // stdin closed + timeout: if the CLI ever prompts when it shouldn't, the
  // run fails fast instead of hanging the smoke suite forever.
  const res = spawnSync(cmd, cmdArgs, {
    cwd,
    encoding: 'utf8',
    input: '',
    timeout: 60_000,
  })
  if (res.error) throw res.error
  if (res.status !== 0) {
    throw new Error(`${cmd} exited with code ${res.status}: ${res.stderr}`)
  }
  return `${res.stdout}${res.stderr}`
}

// CLI-level check: path-style project names must scaffold into the nested
// directory and the "Next steps" cd hint must show the full relative path,
// quoted when it contains spaces.
const cliDir = resolve(root, 'cli-e2e')
mkdirSync(cliDir, { recursive: true })
const cliOut = runCapture(
  process.execPath,
  [
    resolve(__dirname, '..', 'dist', 'index.js'),
    'my apps/web',
    '--yes',
    '--skip-install',
    '--no-git',
    '--pm',
    'npm',
  ],
  cliDir,
)
const expectedCd = `cd "${join('my apps', 'web')}"`
check(cliOut.includes(expectedCd), `cli: cd hint prints ${expectedCd}`)
check(
  existsSync(join(cliDir, 'my apps', 'web', 'package.json')),
  'cli: path-style project was scaffolded',
)
check(
  existsSync(join(cliDir, 'my apps', 'web', '.gitignore')),
  'cli: path-style project has .gitignore',
)
console.log('OK cli-e2e')

// CLI-level check: passing scaffold option flags (without --yes) must run
// fully non-interactively — no prompts, flags win, defaults fill the rest.
// Regression test for: flags given but every option still prompted.
const flagsDir = resolve(root, 'cli-flags')
mkdirSync(flagsDir, { recursive: true })
const flagsOut = runCapture(
  process.execPath,
  [
    resolve(__dirname, '..', 'dist', 'index.js'),
    'web',
    '--compiler',
    '--icons',
    'phosphor',
    '--router',
    '--linter',
    'oxlint',
    '--no-git',
    '--skip-install',
    '--pm',
    'npm',
  ],
  flagsDir,
)
for (const prompt of [
  'Project name',
  'What do you want to use?',
  'Use React Compiler?',
  'Use Tailwind CSS?',
  'Which icon library?',
  'Use shadcn/ui?',
  'Add React Router?',
  'Add TanStack Query?',
  'Which linter?',
  'Initialize a git repository?',
  'Install with',
]) {
  check(!flagsOut.includes(prompt), `cli-flags: no "${prompt}" prompt`)
}
const flagsPkg = JSON.parse(
  readFileSync(join(flagsDir, 'web', 'package.json'), 'utf8'),
)
check(
  Boolean(flagsPkg.devDependencies['babel-plugin-react-compiler']),
  'cli-flags: --compiler applied',
)
check(
  Boolean(flagsPkg.dependencies['@phosphor-icons/react']),
  'cli-flags: --icons phosphor applied',
)
check(!flagsPkg.dependencies['lucide-react'], 'cli-flags: lucide not installed')
check(Boolean(flagsPkg.dependencies['react-router']), 'cli-flags: --router applied')
check(Boolean(flagsPkg.devDependencies.oxlint), 'cli-flags: --linter oxlint applied')
check(!flagsPkg.devDependencies['@biomejs/biome'], 'cli-flags: biome not installed')
check(
  existsSync(join(flagsDir, 'web', '.oxlintrc.json')),
  'cli-flags: .oxlintrc.json exists',
)
check(Boolean(flagsPkg.dependencies.tailwindcss), 'cli-flags: tailwind defaulted on')
check(Boolean(flagsPkg.dependencies.clsx), 'cli-flags: shadcn defaulted on')
check(
  !flagsPkg.dependencies['@tanstack/react-query'],
  'cli-flags: query defaulted off',
)
console.log('OK cli-flags')

function run(cmd, cmdArgs, cwd) {
  const res =
    process.platform === 'win32'
      ? spawnSync(
          process.env.ComSpec ?? 'cmd.exe',
          ['/d', '/s', '/c', cmd, ...cmdArgs],
          { cwd, stdio: 'inherit', windowsVerbatimArguments: true },
        )
      : spawnSync(cmd, cmdArgs, { cwd, stdio: 'inherit' })
  if (res.error) throw res.error
  if (res.status !== 0) {
    throw new Error(`${cmd} ${cmdArgs.join(' ')} exited with code ${res.status} in ${cwd}`)
  }
}

const installArgs = (pm) => (pm === 'yarn' ? [] : ['install'])
const runScript = (pm, script) => (pm === 'npm' ? ['run', script] : [script])

if (full) {
  for (const entry of matrices.filter((m) => m.e2e)) {
    const dir = resolve(root, entry.projectName)
    const pm = entry.options.packageManager

    console.log(`\n[e2e] ${entry.projectName}: ${pm} install`)
    run(pm, installArgs(pm), dir)

    console.log(`[e2e] ${entry.projectName}: build`)
    run(pm, runScript(pm, 'build'), dir)

    console.log(`[e2e] ${entry.projectName}: lint`)
    run(pm, runScript(pm, 'lint'), dir)

    if (entry.options.reactCompiler) {
      // React Compiler emits cache-slot checks against this sentinel symbol;
      // its presence in the bundle proves the compiler actually ran.
      const assetsDir = join(dir, 'dist', 'assets')
      const bundles = readdirSync(assetsDir)
        .filter((f) => f.endsWith('.js'))
        .map((f) => readFileSync(join(assetsDir, f), 'utf8'))
      check(
        bundles.some((b) => b.includes('react.memo_cache_sentinel')),
        `${entry.projectName}: built bundle contains React Compiler output`,
      )
    }
  }
}

if (failures.length > 0) {
  console.error(`\n${failures.length} smoke check(s) failed.`)
  process.exit(1)
}

console.log('\nSmoke scaffold complete →', root)


