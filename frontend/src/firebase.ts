import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

// Firebase configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBhgZDzhSKnaSQlBXnh80XwBbrHyXDj17g',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'kartz-a40d9.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'kartz-a40d9',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'kartz-a40d9.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '240832419779',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:240832419779:web:f8156229e39f9271730f76',
};

// Initialize Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
