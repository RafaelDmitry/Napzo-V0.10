import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const source=readFileSync('web/app.js','utf8')
const extract=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)))
const scope={
 state:'',draw:null,position:null,user:null,token:0,movedByUser:false,locating:false,locationRequest:0,
 views:[],warnings:[],search:0,example:0,
 refresh(){},updateDot(){},tr:en=>en,L:{latLng:(lat,lng)=>({lat,lng})},
 navigator:{geolocation:{}},box:()=>({w:900,h:650})
}
scope.navigator.geolocation.getCurrentPosition=(found,failed)=>Object.assign(scope,{found,failed})
vm.createContext(scope)
vm.runInContext(`
 function showAt(point,z){views.push([point,z])}
 function tell(message){warnings.push(message)}
 function searchOpen(){search++}
 function exampleChooser(){example++}
 ${extract('function frame(){','function target(p)')}
 ${extract('function locate(automatic=false)',"$('gps').onclick")}
 ${extract('function begin(isDemo){',"$('start').onclick")}
`,scope)
const gps={coords:{latitude:35.68,longitude:139.76}}
assert.ok(!source.includes('target(homeStop());'))
scope.frame()
assert.equal(scope.position,null)
scope.locate(true)
scope.found(gps)
assert.equal(scope.views.at(-1)[0].lng,139.76)
assert.equal(scope.position,null)
scope.begin(false);scope.begin(true)
assert.equal(scope.search,1)
assert.equal(scope.example,1)
scope.locate(true);scope.movedByUser=true
scope.found(gps)
assert.equal(scope.views.length,2)
scope.movedByUser=false
scope.locate(true);scope.position={lat:4,lng:5};scope.locationRequest++
scope.found(gps)
assert.equal(scope.views.length,2)
scope.locate();scope.found(gps)
assert.equal(scope.views.length,3)
scope.position=null;scope.user=null;scope.locate(true);scope.failed()
assert.equal(scope.warnings.length,1)
assert.equal(scope.position,null)
console.log('PASS empty map, permission, GPS, late fixes, manual selection and simulation guard')
