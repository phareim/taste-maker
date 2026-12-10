// Cross-store echoes for a Taste item (via sleeper-ekko). Always fail-silent.
import { ITEM_COLUMNS } from '~/server/utils/tasteDb'

export default defineEventHandler(async (event) => {
  await requireAllowedUser(event)
  const config = useRuntimeConfig(event)
  if (!config.ekkoUrl || !config.ekkoKey) return { echoes: [] }

  const db = getTasteDb(event)
  const id = getRouterParam(event, 'id') as string
  const item = await db
    .prepare(`SELECT ${ITEM_COLUMNS}, external_ref FROM taste_item WHERE id = ?`)
    .bind(id)
    .first<any>()
  if (!item) return { echoes: [] }

  const text = [item.title, item.creator, item.body, item.note].filter(Boolean).join(' — ')
  const excludeKeys = [`taste:${item.id}`]
  if (typeof item.external_ref === 'string' && item.external_ref.startsWith('reader-highlight:')) {
    excludeKeys.push(`reader:h:${item.external_ref.slice('reader-highlight:'.length)}`)
  }

  try {
    const baseUrl = String(config.ekkoUrl).replace(/\/$/, '')
    const res = await fetch(`${baseUrl}/echoes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.ekkoKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contextKey: `taste:${item.id}`,
        source: 'taste',
        sourceId: item.id,
        url: item.source_url || null,
        title: item.title || item.body.slice(0, 120),
        text: text.slice(0, 3200),
        excludeSources: ['taste'],
        excludeKeys,
        limit: 4,
      }),
      signal: AbortSignal.timeout(4500),
    })
    if (!res.ok) return { echoes: [] }
    return await res.json()
  } catch {
    return { echoes: [] }
  }
})
