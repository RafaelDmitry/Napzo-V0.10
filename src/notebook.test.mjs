import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {notebook} from '../worker/notebook.mjs'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0002_notebook.sql','utf8'))
const DB={
 prepare(q){return {bind(...args){return {all:()=>({results:db.prepare(q).all(...args)}),run:()=>db.prepare(q).run(...args)}}}},
 batch(statements){return statements.map(s=>s.run())}
}
const call=(owner,command,origin='https://example.org')=>notebook(new Request('https://example.org/api/notebook',command?{
 method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(command)
}:{}),DB,owner)
const data=async(owner,command)=>(await call(owner,command)).json()
const put={op:'put',category:'saved',entry:'1.00000,2.00000',value:{place:['Test','',1,2],time:1}}
assert.equal((await call(null)).status,401)
assert.equal((await call('a',put,'https://different.org')).status,403)
assert.equal((await call('a',{...put,entry:'bad'})).status,400)
assert.equal((await data('a',put)).saved.length,1)
assert.equal((await data('a',put)).saved.length,1)
assert.equal((await data('b')).saved.length,0)
await data('b',{...put,op:'delete',owner:'a'})
assert.equal((await data('a')).saved.length,1)
for(let n=0;n<102;n++)await data('a',{op:'put',category:'history',entry:String(n),value:{...put.value,demo:true,transport:2,trigger:0}})
assert.equal((await data('a')).history.length,100)
assert.equal((await data('a',{op:'clear',category:'history'})).history.length,0)
assert.equal((await data('a',{...put,op:'delete'})).saved.length,0)
console.log('Account isolation, origin, validation, upsert, retention and deletion passed')
