/**
 * Google / Facebook sign-in: making sure a token handed to /auth/callback#token=… comes from a
 * sign-in started on this device.
 *
 * Before leaving for the provider, the app keeps a random nonce and sends it to the API, which hands
 * it back next to the token. A token that comes back with this device's nonce signs in at once.
 * Any other token (a link someone sent, with their own token in it, to put this person in their
 * account; or a sign-in that ended in another browser, e.g. an iPhone's installed app and Safari keep
 * separate storage) is never used silently: the callback screen names the account and asks first.
 */

const NONCE_KEY = 'social_login_nonce'
/** Longer than the API keeps the sign-in open (10 minutes). */
const NONCE_MAX_AGE_MS = 15 * 60 * 1000

/** A fresh nonce for the sign-in about to start, kept on this device. */
export function newSocialNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  const nonce = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  try {
    localStorage.setItem(NONCE_KEY, JSON.stringify({ nonce, at: Date.now() }))
  } catch {
    /* storage unavailable: the callback screen will ask instead */
  }
  return nonce
}

/**
 * Whether this nonce is the one of a sign-in started here, lately. Kept until it expires (not used
 * up): the browser can deliver the same callback twice (Chrome on Android).
 */
export function isOwnSocialNonce(nonce: string | null): boolean {
  if (!nonce) return false
  try {
    const saved = JSON.parse(localStorage.getItem(NONCE_KEY) ?? 'null')
    return !!saved && saved.nonce === nonce && Date.now() - Number(saved.at) < NONCE_MAX_AGE_MS
  } catch {
    return false
  }
}

/** A token that did not come with this device's nonce, waiting for the person to confirm it (memory only). */
let pendingToken: string | null = null

export function setPendingSocialToken(token: string): void {
  pendingToken = token
}

/** The waiting token, once: a reload forgets it (the person just signs in again). */
export function takePendingSocialToken(): string | null {
  const token = pendingToken
  pendingToken = null
  return token
}
