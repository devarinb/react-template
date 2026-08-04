# create-vite-reactstack

Interactive CLI to scaffold a **Vite + React + TypeScript** app with optional Tailwind CSS v4, shadcn/ui, React Compiler, icon libraries, React Router, TanStack Query, and your choice of linter.

## Usage

```bash
npx create-vite-reactstack
# or
npm create vite-reactstack
```

You can pass a project name:

```bash
npx create-vite-reactstack my-app
```

## What it asks

1. Project name
2. TypeScript or JavaScript (JavaScript is gently overridden — TypeScript only)
3. React Compiler (Babel) vs SWC
4. Tailwind CSS
5. Icon library (none / Lucide / Phosphor / Heroicons)
6. shadcn/ui (requires Tailwind)
7. React Router
8. TanStack Query
9. Linter (Biome / ESLint / Oxlint)
10. Initialize git
11. Package manager (npm / pnpm / yarn / bun)

Then it scaffolds the project, optionally runs `git init`, installs dependencies, and prints next steps.

## Local development

```bash
pnpm install
pnpm build
pnpm start          # runs the CLI
# or
node dist/index.js my-app
```

## License

MIT
