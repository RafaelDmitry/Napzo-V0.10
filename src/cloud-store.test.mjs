import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,collection,getDocs,getDocFromServer,runTransaction,setDoc,deleteDoc,updateDoc} from 'firebase/firestore';
import {createStore,applyChange} from '../web/cloud-store.mjs';
const env=await initializeTestEnvironment({projectId:'demo-napzo-010',firestore:{rules:readFileSync('firestore.rules','utf8')}});
try{
 const auth=uid=>env.authenticatedContext(uid,{firebase:{sign_in_provider:'google.com'}}).firestore();
 const db=auth('a'),stranger=auth('b'),guest=env.unauthenticatedContext().firestore();
 const list=createStore({db,doc,getDocFromServer,runTransaction,uid:'a'});
 const ref=doc(db,'notebooks','a');
 const base={saved:[],history:[]};
 const save={category:'saved',op:'put',entry:'1.00000,2.00000',value:{place:['Sample','',1,2],time:1}};
 const hist={category:'history',op:'put',entry:'alarm',value:{...save.value,demo:true,transport:3,trigger:1}};
 assert.deepEqual(await list(),base);
 await list(save);await list(save);await list(hist);
 assert.equal((await list()).saved.length,1);
 for(const other of [guest,stranger,env.authenticatedContext('a',{firebase:{sign_in_provider:'password'}}).firestore()]){
  const otherRef=doc(other,'notebooks','a');
  await assertFails(getDocFromServer(otherRef));
  await assertFails(setDoc(otherRef,base));
  await assertFails(deleteDoc(otherRef));
 }
 await assertFails(getDocs(collection(db,'notebooks')));
 await assertFails(setDoc(doc(db,'other','a'),base));
 await assertFails(updateDoc(ref,{gps:[1,2]}));
 await assertFails(updateDoc(ref,{saved:Array(101).fill('x')}));
 await assertSucceeds(getDocFromServer(ref));
 assert.equal((await list({category:'history',op:'clear'})).history.length,0);
 assert.equal((await list()).saved.length,1);
 await list({...save,op:'delete'});
 assert.equal((await getDocFromServer(ref)).exists(),false);
 let data=base;
 for(let i=0;i<103;i++)data=applyChange(data,{...hist,entry:String(i)});
 assert.equal(data.history.length,100);
 assert.throws(()=>applyChange(data,{...hist,value:{...hist.value,transport:42}}));
 console.log('PASS Firestore owner, isolation, permissions, list bounds and transactions');
}finally{await env.cleanup()}
