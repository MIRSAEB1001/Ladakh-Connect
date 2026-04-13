import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAnalytics, isSupported } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: 'AIzaSyDhCOMgDyxHrC_c5XqqKl_MopFpiZiD00M',
  authDomain: 'ladakh-connect-8fd80.firebaseapp.com',
  projectId: 'ladakh-connect-8fd80',
  storageBucket: 'ladakh-connect-8fd80.firebasestorage.app',
  messagingSenderId: '123365996700',
  appId: '1:123365996700:web:7719b13b22d10d8f299559',
  measurementId: 'G-9DE7J6TDLZ',
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export let analytics:
  | ReturnType<typeof getAnalytics>
  | undefined;

isSupported()
  .then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  })
  .catch(() => {
    analytics = undefined;
  });
