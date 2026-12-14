import { initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'
import { getAuth, setPersistence, browserLocalPersistence } from 'firebase/auth'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDUf-cjem2CwcRp9s701yDbwvDkvwG7LCw',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'secretsanta-1063c.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'secretsanta-1063c',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'secretsanta-1063c.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1052573682153',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:1052573682153:web:f09b78edaed0870da8a378',
}

const app = initializeApp(config)
export const db = getFirestore(app)
export const auth = getAuth(app)
setPersistence(auth, browserLocalPersistence)
