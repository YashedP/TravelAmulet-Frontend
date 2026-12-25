import { answerIdIn } from './routes'

/**
 * Proof that a sign-in began on this site, in this tab, for this answer. From
 * Google or GitHub the visitor comes back signed in already, and a new account
 * is signed in while it is asked for a name, so there an address alone would
 * let a crafted link write to somebody's account.
 *
 * It holds an answer's id, which stands in the address as well, and the time
 * until which it counts: no token, no account and nothing of what the answer says. It is
 * good once, and as long as the API keeps its own half of the sign-in.
 */
const key = 'travelamulet_save_after_sign_in'
const goodFor = 10 * 60_000

type Marker = { id: string; until: number }

/** Called where a signed-out visitor signs in. No answer, no marker. */
export function markSaveAfterSignIn(id: string | undefined) {
  try {
    if (!id) return window.sessionStorage.removeItem(key)
    const marker: Marker = { id, until: Date.now() + goodFor }
    window.sessionStorage.setItem(key, JSON.stringify(marker))
  } catch {
    // Without it the visitor still gets to the answer, and presses Save there.
  }
}

/** Whether the sign-in that just ended began here for this answer. Asked once. */
export function takeSaveAfterSignIn(id: string | undefined) {
  try {
    const stored = window.sessionStorage.getItem(key)
    window.sessionStorage.removeItem(key)
    const marker = JSON.parse(stored ?? 'null') as Partial<Marker> | null
    const left = Number(marker?.until) - Date.now()
    return (
      id !== undefined &&
      // the API gives the id back in small letters
      answerIdIn(marker?.id)?.toLowerCase() === id.toLowerCase() &&
      left > 0 &&
      left <= goodFor
    )
  } catch {
    return false
  }
}
