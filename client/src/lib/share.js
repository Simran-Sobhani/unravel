// Share links carry the code itself in the URL (?code=...&step=...), so no database is needed.
// The code is UTF-8 encoded, then base64url (URL-safe base64 without padding).

export function encodeCode(code) {
  const bytes = new TextEncoder().encode(code)
  let binary = ''
  bytes.forEach((b) => { binary += String.fromCharCode(b) })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeCode(encoded) {
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
    const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
    return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)))
  } catch {
    return null
  }
}

export function shareUrl(code, step) {
  const url = new URL(window.location.href)
  url.search = ''
  url.searchParams.set('code', encodeCode(code))
  if (step > 1) url.searchParams.set('step', String(step))
  return url.toString()
}

/** Save text as a file in the user's Downloads. */
export function download(fileName, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
