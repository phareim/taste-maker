// Read-only item listing for the Ekko resurfacing indexer (Bearer TASTE_EKKO_KEY).
import { ITEM_COLUMNS } from '~/server/utils/tasteDb'

export default defineEventHandler(async (event) => {
  requireIngestKey(event, 'TASTE_EKKO_KEY')
  const db = getTasteDb(event)
  const { results } = await db
    .prepare(
      `SELECT ${ITEM_COLUMNS}, external_ref FROM taste_item WHERE status IN ('captured', 'canon') ORDER BY created_at DESC LIMIT 1000`
    )
    .all()
  return { items: results }
})
