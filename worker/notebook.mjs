// The owner comes from the hosting gateway. Never accept an owner from the form.
export async function notebook(request, db, owner) {
  const reply = (data, status=200) => Response.json(data, {
    status, headers: {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
  })
  if (!owner) return reply({},401)
  if (request.headers.get('Sec-Fetch-Site') === 'cross-site') return reply({},403)
  const write = request.method === 'POST'
  if (!write && request.method !== 'GET') return reply({},405)
  try {
    if (write) {
      if (request.headers.get('Origin') !== new URL(request.url).origin ||
          request.headers.get('Content-Type') !== 'application/json') return reply({},403)
      const text = await request.text()
      if (text.length > 4096) return reply({},413)
      let command
      try {command = JSON.parse(text)} catch {return reply({},400)}
      const {op, category, entry, value} = command ?? {}
      if (!['saved','history'].includes(category)) return reply({},400)
      const bind = (sql, ...args) => db.prepare(sql).bind(owner, category, ...args)
      if (op === 'clear' && category === 'history') {
        await bind('DELETE FROM notebook WHERE owner=? AND category=?').run()
      } else {
        if (typeof entry !== 'string' || !/^[0-9a-z.,-]{1,70}$/i.test(entry)) return reply({},400)
        if (op === 'delete') {
          await bind('DELETE FROM notebook WHERE owner=? AND category=? AND entry=?',entry).run()
        } else if (op === 'put') {
          const {place, time, transport, trigger, demo} = value ?? {}
          if (!Array.isArray(place) || place.length !== 4 || typeof place[0] !== 'string' ||
              !place[0].trim() || place[0].length > 180 || typeof place[1] !== 'string' ||
              place[1].length > 300 || !Number.isFinite(place[2]) || Math.abs(place[2]) > 86 ||
              !Number.isFinite(place[3]) || Math.abs(place[3]) > 180 ||
              !Number.isSafeInteger(time) || time < 0 || time > 8640000000000000) return reply({},400)
          const data = {place,time,entry}
          if (category === 'history') {
            if (!Number.isInteger(transport) || transport<0 || transport>6 ||
                !Number.isInteger(trigger) || trigger<0 || trigger>5 ||
                typeof demo !== 'boolean') return reply({},400)
            Object.assign(data,{transport,trigger,demo})
          } else if (entry !== place.slice(2).map(n=>n.toFixed(5)).join(',')) return reply({},400)
          const insert = bind('INSERT OR REPLACE INTO notebook VALUES (?,?,?,?,?)',entry,JSON.stringify(data),Date.now())
          const prune = bind('DELETE FROM notebook WHERE owner=? AND category=? AND rowid IN (SELECT rowid FROM notebook WHERE owner=? AND category=? ORDER BY modified DESC,rowid DESC LIMIT -1 OFFSET 100)',owner,category)
          await db.batch([insert,prune])
        } else return reply({},400)
      }
    }
    const {results} = await db.prepare('SELECT category,payload FROM notebook WHERE owner=? ORDER BY modified DESC,rowid DESC').bind(owner).all()
    const data = {saved:[],history:[]}
    for (const row of results) data[row.category].push(JSON.parse(row.payload))
    return reply(data)
  } catch {return reply({},503)}
}
