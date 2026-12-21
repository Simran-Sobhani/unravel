/** Send code to the server and get its trace back. Throws an Error with a readable message. */
export async function traceCode(code) {
  let res
  try {
    res = await fetch('/api/trace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    })
  } catch {
    throw new Error('Could not reach the Unravel server. Is it running? (npm run dev in server/)')
  }

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new Error(data?.error ?? `The server answered with an error (${res.status}).`)
  }
  return data
}
