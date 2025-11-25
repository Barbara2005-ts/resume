import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';
const firebaseConfig = {
  apiKey: "AIzaSyBh59pu013Kv7sEaNr_QNStrjt6ReSO51A",
  authDomain: "resumebuilder-1e3bd.firebaseapp.com",
  projectId: "resumebuilder-1e3bd",
  storageBucket: "resumebuilder-1e3bd.firebasestorage.app",
  messagingSenderId: "576092927998",
  appId: "1:576092927998:web:8eea8cd2c5575b3faeb2af",
  measurementId: "G-Y0L9D5WZXZ"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);
export default app;