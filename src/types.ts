export type IconLibrary = 'none' | 'lucide' | 'phosphor' | 'heroicons'
export type Linter = 'eslint' | 'biome' | 'oxlint'
export type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun'

export interface ScaffoldOptions {
  projectName: string
  targetDir: string
  reactCompiler: boolean
  tailwind: boolean
  icons: IconLibrary
  shadcn: boolean
  router: boolean
  query: boolean
  linter: Linter
  git: boolean
  packageManager: PackageManager
}
