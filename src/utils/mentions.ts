/**
 * @mentions in what people write. The API stores a mention as a token, @[Ana Silva](12): names
 * aren't unique, so it keeps the id. The box shows "@Ana Silva" instead: the people picked
 * from the @ picker are remembered (`picked`, name → id) and turned into tokens on sending.
 * Typing over a picked name ("@Ana Silv") leaves it as plain text.
 */

const TOKEN = /@\[([^[\]\r\n]{1,120})\]\((\d{1,10})\)/g

export type MentionSegment = { text: string } | { mention: { id: number; name: string } }

/** A message's text in pieces: plain text and mentions, for showing it. */
export function mentionSegments(body: string | null | undefined): MentionSegment[] {
  const text = body ?? ''
  const segments: MentionSegment[] = []
  let last = 0

  for (const match of text.matchAll(TOKEN)) {
    const index = match.index ?? 0
    if (index > last) segments.push({ text: text.slice(last, index) })
    segments.push({ mention: { id: Number(match[2]), name: match[1] } })
    last = index + match[0].length
  }
  if (last < text.length) segments.push({ text: text.slice(last) })

  return segments
}

/** "@[Ana Silva](12)" → "@Ana Silva", and who was mentioned, to edit a message in the box. */
export function tokensToDisplay(body: string | null | undefined): { text: string; picked: Map<string, number> } {
  const picked = new Map<string, number>()
  const text = (body ?? '').replace(TOKEN, (_, name: string, id: string) => {
    picked.set(name, Number(id))
    return `@${name}`
  })

  return { text, picked }
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** "@Ana Silva" → "@[Ana Silva](12)" for each picked name still written whole. */
export function displayToTokens(text: string, picked: Map<string, number>): string {
  if (!picked.size) return text

  // the longest names first: "@Ana Silva" before "@Ana"
  const names = [...picked.keys()].sort((a, b) => b.length - a.length)
  const pattern = new RegExp(`@(${names.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}])`, 'gu')

  return text.replace(pattern, (_, name: string) => `@[${name}](${picked.get(name)})`)
}

/** The text as plain words ("@Ana Silva"), e.g. for a preview. */
export function plainMentions(body: string | null | undefined): string {
  return (body ?? '').replace(TOKEN, '@$1')
}
