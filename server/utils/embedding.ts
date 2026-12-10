// Embeddings isolated so every write route calls one function.
// Prefers Google Gemini (gemini-embedding-001, 768 dims) since NVIDIA EOL'd
// nv-embedqa-e5-v5 in Aug 2026; retains the NIM path when only NVIDIA_API_KEY
// is configured. Always graceful: on any failure returns null and never throws.

const GEMINI_EMBED_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent'
const NIM_EMBEDDINGS_URL = 'https://integrate.api.nvidia.com/v1/embeddings'
const EMBED_MODEL = 'nvidia/nv-embedqa-e5-v5'

export async function embedText(
  env: { GEMINI_API_KEY?: string; NVIDIA_API_KEY?: string } | undefined,
  text: string
): Promise<number[] | null> {
  const input = text?.slice(0, 8000) || ' '

  if (env?.GEMINI_API_KEY) {
    try {
      const res = await fetch(GEMINI_EMBED_URL, {
        method: 'POST',
        headers: {
          'x-goog-api-key': env.GEMINI_API_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'models/gemini-embedding-001',
          taskType: 'SEMANTIC_SIMILARITY',
          outputDimensionality: 768,
          content: { parts: [{ text: input.slice(0, 3200) }] },
        }),
        signal: AbortSignal.timeout(10_000),
      })
      if (!res.ok) {
        console.error('embedText: Gemini returned non-2xx', res.status)
        return null
      }
      const data: any = await res.json()
      const embedding = data?.embedding?.values
      if (!Array.isArray(embedding) || embedding.length === 0) {
        console.error('embedText: unexpected Gemini response shape')
        return null
      }
      return embedding as number[]
    } catch (err) {
      console.error('embedText: Gemini call failed', err)
      return null
    }
  }

  if (!env?.NVIDIA_API_KEY) return null

  try {
    const res = await fetch(NIM_EMBEDDINGS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.NVIDIA_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: EMBED_MODEL,
        input: [input],
        input_type: 'passage',
        truncate: 'END',
      }),
      signal: AbortSignal.timeout(10_000),
    })

    if (!res.ok) {
      console.error('embedText: NIM returned non-2xx', res.status)
      return null
    }

    const data: any = await res.json()
    const embedding = data?.data?.[0]?.embedding
    if (!Array.isArray(embedding) || embedding.length === 0) {
      console.error('embedText: unexpected NIM response shape')
      return null
    }

    return embedding as number[]
  } catch (err) {
    console.error('embedText: NIM call failed', err)
    return null
  }
}

// Standard cosine similarity. Guards zero-norm and mismatched-dimension vectors.
export function cosine(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length) return 0
  let dot = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  if (normA === 0 || normB === 0) return 0
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}
