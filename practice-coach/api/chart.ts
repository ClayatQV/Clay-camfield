import { chart } from './_lib/handlers.js'
import { json, readBody, route } from './_lib/http.js'
import { ChartRequestSchema } from './_lib/schemas.js'

export const maxDuration = 120

export const POST = route(async (req) => {
  const body = await readBody(req, ChartRequestSchema)
  if (!body.ok) return body.res
  return json(await chart(body.data))
})
