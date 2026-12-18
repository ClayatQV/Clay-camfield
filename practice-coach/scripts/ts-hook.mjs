// Node resolve hook: the repo imports TypeScript with ".js" specifiers (what
// Vercel's per-file compile and Vite both expect). When Node is running the
// sources directly (type stripping), map "x.js" to "x.ts" if that file exists.
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export async function resolve(specifier, context, next) {
  if (specifier.startsWith('.') && specifier.endsWith('.js') && context.parentURL) {
    const ts = new URL(specifier.slice(0, -3) + '.ts', context.parentURL)
    if (existsSync(fileURLToPath(ts))) return { url: ts.href, shortCircuit: true }
  }
  return next(specifier, context)
}
