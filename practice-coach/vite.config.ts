/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

/**
 * Tiny hand-rolled replacement for a PWA plugin: after the build, list every
 * emitted file and inject it into dist/sw.js as the precache manifest, with a
 * cache version derived from the file contents. Keeps dependencies at zero.
 */
function swPrecache(): Plugin {
  let outDir = 'dist'
  return {
    name: 'sw-precache',
    apply: 'build',
    configResolved(c) {
      outDir = path.resolve(c.root, c.build.outDir)
    },
    closeBundle() {
      const swPath = path.join(outDir, 'sw.js')
      if (!fs.existsSync(swPath)) return
      const files: string[] = []
      const walk = (dir: string) => {
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, e.name)
          if (e.isDirectory()) walk(p)
          else files.push(path.relative(outDir, p).split(path.sep).join('/'))
        }
      }
      walk(outDir)
      // The chord model, the inference runtime and the listening worker are fetched on first use (see sw.js), not precached.
      const list = files.filter((f) => f !== 'sw.js' && !f.endsWith('.map') && !f.startsWith('models/') && !f.endsWith('.wasm') && !/assets\/worker-/.test(f)).sort()
      const h = createHash('sha1')
      for (const f of list) h.update(f).update(fs.readFileSync(path.join(outDir, f)))
      const version = h.digest('hex').slice(0, 12)
      const sw = fs
        .readFileSync(swPath, 'utf8')
        .replace('__CACHE_VERSION__', version)
        .replace("['__PRECACHE__']", JSON.stringify(['./', ...list]))
      fs.writeFileSync(swPath, sw)
    },
  }
}

/**
 * Local dev/preview: mount the same API handlers Vercel runs from /api, so the
 * AI coach works on localhost. Needs ANTHROPIC_API_KEY and APP_PASSCODE in the
 * environment (e.g. a .env.local file, which git ignores).
 */
function apiMount(): Plugin {
  let root = process.cwd()
  const built = new Map<string, { mtime: number; url: string }>()
  /** Bundle one api/<name>.ts with esbuild (deps external) so Node can import it, regardless of TS import style. */
  const load = async (name: string) => {
    // One dispatcher serves every route (Vercel's function limit); a per-route file still wins if it exists.
    const own = path.join(root, 'api', `${name}.ts`)
    const src = fs.existsSync(own) ? own : path.join(root, 'api', '[name].ts')
    name = fs.existsSync(own) ? name : 'dispatch'
    const stat = fs.statSync(src)
    const deps = fs.readdirSync(path.join(root, 'api', '_lib')).map((f) => fs.statSync(path.join(root, 'api', '_lib', f)).mtimeMs)
    const mtime = Math.max(stat.mtimeMs, ...deps)
    const hit = built.get(name)
    if (hit && hit.mtime === mtime) return import(hit.url)
    const { build: viteBuild } = await import('vite')
    const outDir = path.join(root, 'node_modules', '.api-dev', name)
    const stamp = String(Math.round(mtime))
    await viteBuild({
      configFile: false,
      root,
      logLevel: 'silent',
      build: {
        ssr: src,
        outDir,
        emptyOutDir: true,
        minify: false,
        rollupOptions: { output: { entryFileNames: `${name}.${stamp}.mjs`, format: 'es' } },
      },
    })
    const outfile = path.join(outDir, `${name}.${stamp}.mjs`)
    const url = pathToFileURL(outfile).href
    built.set(name, { mtime, url })
    return import(url)
  }
  const mount = (server: { middlewares: { use: (fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse, next: () => void) => void) => void } }) => {
    server.middlewares.use((req, res, next) => {
      const url = req.url ?? ''
      if (!url.startsWith('/api/')) return next()
      const name = url.slice(5).split('?')[0].replace(/[^a-z-]/g, '')
      if (!name) return next()
      void (async () => {
        try {
          const mod = (await load(name)) as Record<string, (r: Request) => Promise<Response>>
          const chunks: Buffer[] = []
          for await (const c of req) chunks.push(c as Buffer)
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
          const body = chunks.length ? Buffer.concat(chunks) : undefined
          const fn = mod[req.method ?? 'GET'] ?? mod.default
          if (!fn) throw new Error(`no ${req.method} handler`)
          const r = await fn(new Request(`http://localhost${url}`, { method: req.method, headers, body }))
          res.statusCode = r.status
          r.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(Buffer.from(await r.arrayBuffer()))
        } catch (e) {
          res.statusCode = 404
          res.end(JSON.stringify({ error: `No such API route: ${name}`, detail: String(e) }))
        }
      })()
    })
  }
  return {
    name: 'api-mount',
    configResolved(c) {
      root = c.root
    },
    configureServer: mount,
    configurePreviewServer: mount,
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), swPrecache(), apiMount()],
  test: {
    environment: 'node',
  },
})
