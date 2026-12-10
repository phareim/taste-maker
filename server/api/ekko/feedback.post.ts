export default defineEventHandler(async (event) => {
  await requireAllowedUser(event)
  const config = useRuntimeConfig(event)
  if (!config.ekkoUrl || !config.ekkoKey) return { ok: false }
  const body = await readBody(event).catch(() => ({}))
  try {
    const baseUrl = String(config.ekkoUrl).replace(/\/$/, '')
    const res = await fetch(`${baseUrl}/feedback`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.ekkoKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: body?.action,
        itemKey: body?.itemKey,
        contextKey: body?.contextKey,
        days: body?.days,
      }),
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return { ok: false }
    return await res.json()
  } catch {
    return { ok: false }
  }
})
