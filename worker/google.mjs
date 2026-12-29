// Only an ID token issued for this deployment can select an account.
export async function googleOwner(request, clientId, client) {
  if (!clientId || !client || request.headers.get('Sec-Fetch-Site')==='cross-site') return null
  const match = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(request.headers.get('Authorization')||'')
  if (!match || match[1].length > 8192) return null
  try {
    const ticket = await client.verifyIdToken({idToken:match[1],audience:clientId})
    const user = ticket.getPayload()
    if (!user?.sub || user.aud!==clientId || !(user.exp > Date.now()/1000)) return null
    return 'google:' + user.sub
  } catch { return null }
}
