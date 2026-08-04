import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import type { IconLibrary, ScaffoldOptions } from './types.js'
import { getPackageName, getTemplatesDir } from './utils.js'

const DEPS = {
  react: '^19.2.8',
  'react-dom': '^19.2.8',
  vite: '^8.2.0',
  typescript: '~7.0.2',
  '@types/react': '^19.2.18',
  '@types/react-dom': '^19.2.4',
  '@types/node': '^26.1.2',
  '@vitejs/plugin-react': '^6.0.5',
  '@vitejs/plugin-react-swc': '^4.3.3',
  'babel-plugin-react-compiler': '1.0.0',
  '@rolldown/plugin-babel': '^0.2.3',
  '@babel/core': '^7.28.5',
  '@types/babel__core': '^7.20.5',
  tailwindcss: '^4.3.3',
  '@tailwindcss/vite': '^4.3.3',
  'tw-animate-css': '^1.4.0',
  'class-variance-authority': '^0.7.1',
  clsx: '^2.1.1',
  'tailwind-merge': '^3.6.0',
  'lucide-react': '^1.28.0',
  '@phosphor-icons/react': '^2.1.10',
  '@heroicons/react': '^2.2.0',
  'react-router': '^8.3.0',
  '@tanstack/react-query': '^5.101.4',
  '@biomejs/biome': '^2.5.6',
  eslint: '^10.8.0',
  '@eslint/js': '^10.8.0',
  'typescript-eslint': '^8.66.0',
  'eslint-plugin-react-hooks': '^7.1.1',
  'eslint-plugin-react-refresh': '^0.5.3',
  globals: '^17.0.0',
  oxlint: '^1.77.0',
} as const

function ensureDir(path: string) {
  mkdirSync(path, { recursive: true })
}

function write(path: string, content: string) {
  ensureDir(dirname(path))
  writeFileSync(path, content, 'utf8')
}

function copyOverlay(overlayName: string, targetDir: string) {
  const src = join(getTemplatesDir(), 'overlays', overlayName)
  if (!existsSync(src)) return
  cpSync(src, targetDir, { recursive: true })
}

function iconPackage(icons: IconLibrary): string | undefined {
  switch (icons) {
    case 'lucide':
      return 'lucide-react'
    case 'phosphor':
      return '@phosphor-icons/react'
    case 'heroicons':
      return '@heroicons/react'
    default:
      return undefined
  }
}

function shadcnIconLibrary(icons: IconLibrary): string {
  switch (icons) {
    case 'lucide':
      return 'lucide'
    case 'phosphor':
      return 'phosphor'
    case 'heroicons':
      return 'heroicons'
    default:
      return 'lucide'
  }
}

function stackLabels(options: ScaffoldOptions): string[] {
  const labels = ['React 19', 'Vite', 'TypeScript']
  labels.push(options.reactCompiler ? 'React Compiler' : 'SWC')
  if (options.tailwind) labels.push('Tailwind CSS v4')
  if (options.shadcn) labels.push('shadcn/ui')
  if (options.icons !== 'none') {
    labels.push(
      options.icons === 'lucide'
        ? 'lucide-react'
        : options.icons === 'phosphor'
          ? 'Phosphor Icons'
          : 'Heroicons',
    )
  }
  if (options.router) labels.push('React Router')
  if (options.query) labels.push('TanStack Query')
  labels.push(
    options.linter === 'biome'
      ? 'Biome'
      : options.linter === 'oxlint'
        ? 'Oxlint'
        : 'ESLint',
  )
  return labels
}

function buildPackageJson(options: ScaffoldOptions) {
  const name = getPackageName(options.projectName)
  const dependencies: Record<string, string> = {
    react: DEPS.react,
    'react-dom': DEPS['react-dom'],
  }
  const devDependencies: Record<string, string> = {
    '@types/node': DEPS['@types/node'],
    '@types/react': DEPS['@types/react'],
    '@types/react-dom': DEPS['@types/react-dom'],
    typescript: DEPS.typescript,
    vite: DEPS.vite,
  }

  if (options.reactCompiler) {
    devDependencies['@vitejs/plugin-react'] = DEPS['@vitejs/plugin-react']
    devDependencies['babel-plugin-react-compiler'] =
      DEPS['babel-plugin-react-compiler']
    devDependencies['@rolldown/plugin-babel'] = DEPS['@rolldown/plugin-babel']
    devDependencies['@babel/core'] = DEPS['@babel/core']
    devDependencies['@types/babel__core'] = DEPS['@types/babel__core']
  } else {
    devDependencies['@vitejs/plugin-react-swc'] =
      DEPS['@vitejs/plugin-react-swc']
  }

  // typescript-eslint supports TypeScript >=4.8.4 <6.1.0
  if (options.linter === 'eslint') {
    devDependencies.typescript = '~6.0.0'
  }

  if (options.tailwind) {
    dependencies.tailwindcss = DEPS.tailwindcss
    dependencies['@tailwindcss/vite'] = DEPS['@tailwindcss/vite']
  }

  if (options.shadcn) {
    dependencies['class-variance-authority'] = DEPS['class-variance-authority']
    dependencies.clsx = DEPS.clsx
    dependencies['tailwind-merge'] = DEPS['tailwind-merge']
    dependencies['tw-animate-css'] = DEPS['tw-animate-css']
  }

  const iconPkg = iconPackage(options.icons)
  if (iconPkg) {
    dependencies[iconPkg] = DEPS[iconPkg as keyof typeof DEPS]
  }

  if (options.router) {
    dependencies['react-router'] = DEPS['react-router']
  }

  if (options.query) {
    dependencies['@tanstack/react-query'] = DEPS['@tanstack/react-query']
  }

  const scripts: Record<string, string> = {
    dev: 'vite',
    build: 'tsc -b && vite build',
    preview: 'vite preview',
  }

  if (options.linter === 'biome') {
    devDependencies['@biomejs/biome'] = DEPS['@biomejs/biome']
    scripts.lint = 'biome lint .'
    scripts['lint:fix'] = 'biome lint --write .'
    scripts.format = 'biome format --write .'
  } else if (options.linter === 'oxlint') {
    devDependencies.oxlint = DEPS.oxlint
    scripts.lint = 'oxlint .'
  } else {
    devDependencies.eslint = DEPS.eslint
    devDependencies['@eslint/js'] = DEPS['@eslint/js']
    devDependencies['typescript-eslint'] = DEPS['typescript-eslint']
    devDependencies['eslint-plugin-react-hooks'] =
      DEPS['eslint-plugin-react-hooks']
    devDependencies['eslint-plugin-react-refresh'] =
      DEPS['eslint-plugin-react-refresh']
    devDependencies.globals = DEPS.globals
    scripts.lint = 'eslint .'
  }

  return {
    name,
    private: true,
    version: '0.0.0',
    type: 'module',
    scripts,
    dependencies,
    devDependencies,
  }
}

function buildViteConfig(options: ScaffoldOptions): string {
  const imports: string[] = [
    `import path from 'node:path'`,
    `import { defineConfig } from 'vite'`,
  ]

  if (options.reactCompiler) {
    imports.push(
      `import react, { reactCompilerPreset } from '@vitejs/plugin-react'`,
    )
    imports.push(`import babel from '@rolldown/plugin-babel'`)
  } else {
    imports.push(`import react from '@vitejs/plugin-react-swc'`)
  }

  if (options.tailwind) {
    imports.push(`import tailwindcss from '@tailwindcss/vite'`)
  }

  const plugins: string[] = options.reactCompiler
    ? ['react()', 'babel({ presets: [reactCompilerPreset()] })']
    : ['react()']

  if (options.tailwind) {
    plugins.push('tailwindcss()')
  }

  return `${imports.join('\n')}

export default defineConfig({
  plugins: [${plugins.join(', ')}],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
})
`
}

function buildMainTsx(options: ScaffoldOptions): string {
  const imports = [
    `import { StrictMode } from 'react'`,
    `import { createRoot } from 'react-dom/client'`,
    `import './index.css'`,
    `import App from './App.tsx'`,
  ]

  let tree = '<App />'

  if (options.query) {
    imports.push(
      `import { QueryClient, QueryClientProvider } from '@tanstack/react-query'`,
    )
    tree = `<QueryClientProvider client={queryClient}>
      ${tree}
    </QueryClientProvider>`
  }

  if (options.router) {
    imports.push(`import { BrowserRouter } from 'react-router'`)
    tree = `<BrowserRouter>
      ${tree}
    </BrowserRouter>`
  }

  const querySetup = options.query
    ? `\nconst queryClient = new QueryClient()\n`
    : '\n'

  return `${imports.join('\n')}
${querySetup}
const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Root element not found')
}

createRoot(rootElement).render(
  <StrictMode>
    ${tree}
  </StrictMode>,
)
`
}

function buildAppTsx(options: ScaffoldOptions): string {
  const labels = stackLabels(options)
  const listLiteral = labels.map((l) => `'${l}'`).join(', ')

  if (options.router) {
    return `import { Route, Routes } from 'react-router'

function Home() {
  const tech = [${listLiteral}]

  return (
    <main${options.tailwind ? ` className="min-h-dvh flex items-center justify-center p-6"` : ''}>
      <div${options.tailwind ? ` className="max-w-xl w-full space-y-4 text-center"` : ''}>
        <h1${options.tailwind ? ` className="text-3xl font-bold"` : ''}>You're ready</h1>
        <p${options.tailwind ? ` className="text-sm opacity-80"` : ''}>
          Stack included out of the box:
        </p>
        <ul${options.tailwind ? ` className="grid sm:grid-cols-2 gap-2 text-left"` : ''}>
          {tech.map((t) => (
            <li
              key={t}
              ${options.tailwind ? `className="rounded-md border px-3 py-2 text-sm"` : ''}
            >
              {t}
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
    </Routes>
  )
}
`
  }

  return `function App() {
  const tech = [${listLiteral}]

  return (
    <main${options.tailwind ? ` className="min-h-dvh flex items-center justify-center p-6"` : ''}>
      <div${options.tailwind ? ` className="max-w-xl w-full space-y-4 text-center"` : ''}>
        <h1${options.tailwind ? ` className="text-3xl font-bold"` : ''}>You're ready</h1>
        <p${options.tailwind ? ` className="text-sm opacity-80"` : ''}>
          Stack included out of the box:
        </p>
        <ul${options.tailwind ? ` className="grid sm:grid-cols-2 gap-2 text-left"` : ''}>
          {tech.map((t) => (
            <li
              key={t}
              ${options.tailwind ? `className="rounded-md border px-3 py-2 text-sm"` : ''}
            >
              {t}
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}

export default App
`
}

function buildIndexCss(options: ScaffoldOptions): string {
  if (options.tailwind) {
    return `@import "tailwindcss";

body {
  margin: 0;
  min-width: 320px;
  min-height: 100vh;
}
`
  }
  return `body {
  margin: 0;
  min-width: 320px;
  min-height: 100vh;
  font-family: system-ui, sans-serif;
}
`
}

function buildComponentsJson(options: ScaffoldOptions): string {
  return `${JSON.stringify(
    {
      $schema: 'https://ui.shadcn.com/schema.json',
      style: 'new-york',
      rsc: false,
      tsx: true,
      tailwind: {
        config: '',
        css: 'src/index.css',
        baseColor: 'zinc',
        cssVariables: true,
        prefix: '',
      },
      aliases: {
        components: '@/components',
        utils: '@/lib/utils',
        ui: '@/components/ui',
        lib: '@/lib',
        hooks: '@/hooks',
      },
      iconLibrary: shadcnIconLibrary(options.icons),
    },
    null,
    2,
  )}\n`
}

function buildIndexHtml(projectName: string): string {
  const title = getPackageName(projectName)
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/vite.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`
}

export function scaffoldProject(options: ScaffoldOptions) {
  const templatesDir = getTemplatesDir()
  const baseDir = join(templatesDir, 'base')
  const target = options.targetDir

  if (existsSync(target) && readdirSync(target).length > 0) {
    throw new Error(`Target directory is not empty: ${target}`)
  }

  ensureDir(target)
  cpSync(baseDir, target, { recursive: true })

  write(join(target, 'package.json'), `${JSON.stringify(buildPackageJson(options), null, 2)}\n`)
  if (options.packageManager === 'pnpm') {
    const builds: string[] = ['  esbuild: true']
    if (!options.reactCompiler) builds.push("  '@swc/core': true")
    if (options.linter === 'biome') builds.push("  '@biomejs/biome': true")
    write(
      join(target, 'pnpm-workspace.yaml'),
      `allowBuilds:\n${builds.join('\n')}\n`,
    )
  }
  write(join(target, 'vite.config.ts'), buildViteConfig(options))
  write(join(target, 'index.html'), buildIndexHtml(options.projectName))
  write(join(target, 'src', 'main.tsx'), buildMainTsx(options))
  write(join(target, 'src', 'App.tsx'), buildAppTsx(options))

  if (options.shadcn) {
    copyOverlay('shadcn', target)
    write(join(target, 'components.json'), buildComponentsJson(options))
    write(join(target, 'src', 'components', 'ui', '.gitkeep'), '')
  } else {
    write(join(target, 'src', 'index.css'), buildIndexCss(options))
  }

  if (options.linter === 'biome') {
    copyOverlay('biome', target)
  } else if (options.linter === 'eslint') {
    copyOverlay('eslint', target)
  } else {
    copyOverlay('oxlint', target)
  }
}
