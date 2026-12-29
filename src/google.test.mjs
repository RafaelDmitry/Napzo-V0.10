import assert from 'node:assert/strict'
import {googleOwner} from '../worker/google.mjs'
import {OAuth2Client} from 'google-auth-library'
const request=new Request('https://example.org/api/notebook',{headers:{Authorization:'Bearer a.b.c'}})
const identity={sub:'example',aud:'napzo',exp:Date.now()/1000+300}
const client={async verifyIdToken(options){
 assert.equal(options.audience,'napzo')
 return {getPayload:()=>identity}
}}
assert.equal(await googleOwner(request,'napzo',client),'google:example')
identity.exp=1
assert.equal(await googleOwner(request,'napzo',client),null)
assert.equal(await googleOwner(new Request(request.url),'napzo',new OAuth2Client()),null)
assert.equal(await googleOwner(request,'napzo',{verifyIdToken(){throw Error('invalid')}}),null)
assert.equal(await googleOwner(request,'',client),null)
console.log('PASS Google account adapter, expiry and rejected credentials (offline fixtures)')
