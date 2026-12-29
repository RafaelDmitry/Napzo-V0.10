import {firebaseConfig} from './firebase-config.js';
import {createStore} from './cloud-store.mjs';

let account;
export async function prepare() {
  if (!firebaseConfig?.projectId) throw Object.assign(Error('Configuration missing'),{code:'config'});
  if (account) return account;
  const [{initializeApp},authSDK,fire]=await Promise.all([
    import('https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js')
  ]);
  const app=initializeApp(firebaseConfig,'napzo-v010');
  // Each Pages project shares an origin. Discard this session on reload.
  const auth=authSDK.initializeAuth(app,{
    persistence:authSDK.inMemoryPersistence,
    popupRedirectResolver:authSDK.browserPopupRedirectResolver
  });
  const db=fire.getFirestore(app);
  const provider=new authSDK.GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  let store,uid;
  account={
    async login(lang) {
      auth.languageCode=lang;
      const {user}=await authSDK.signInWithPopup(auth,provider);
      uid=user.uid;
      store=createStore({db,doc:fire.doc,getDocFromServer:fire.getDocFromServer,runTransaction:fire.runTransaction,uid});
    },
    async book(command) {
      if (!uid || uid!==auth.currentUser?.uid) throw Error('Sign in again');
      return store(command);
    },
    get label(){return auth.currentUser?.displayName||auth.currentUser?.email||'Google'},
    async logout(){
      await authSDK.signOut(auth);
      store=null;uid=null;
    }
  };
  return account;
}
