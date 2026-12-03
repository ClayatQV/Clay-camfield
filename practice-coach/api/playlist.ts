import { readPlaylist } from './_lib/playlist.js'
import { json, readBody, route } from './_lib/http.js'
import { PlaylistRequestSchema } from './_lib/schemas.js'

export const maxDuration = 60

export const POST = route(async (req) => {
  const body = await readBody(req, PlaylistRequestSchema)
  if (!body.ok) return body.res
  try {
    return json(await readPlaylist(body.data.url))
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Could not read that playlist.' }, 502)
  }
})
