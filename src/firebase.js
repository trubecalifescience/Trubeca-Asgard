import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: 'AIzaSyBPvlkFAvfE4p_0yLNeDkDO9Hn8X5a5ZoQ',
  authDomain: 'trubeca-asgard-erp-v2.firebaseapp.com',
  projectId: 'trubeca-asgard-erp-v2',
  storageBucket: 'trubeca-asgard-erp-v2.firebasestorage.app',
  messagingSenderId: '873975165608',
  appId: '1:873975165608:web:afb276f1e2dbc3437fc89d',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
export const storage = getStorage(app);
