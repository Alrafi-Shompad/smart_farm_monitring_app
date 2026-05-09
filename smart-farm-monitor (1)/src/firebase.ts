import { initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: "AIzaSyA-NcwLLaK_2X7f583SYhjk1Y5Z84mkQ0k",
  authDomain: "mysmartfarm-fff50.firebaseapp.com",
  databaseURL: "https://mysmartfarm-fff50-default-rtdb.firebaseio.com",
  projectId: "mysmartfarm-fff50",
  storageBucket: "mysmartfarm-fff50.firebasestorage.app",
  messagingSenderId: "653060170396",
  appId: "1:653060170396:android:8113e8f19cb19b6b5a8359"
};

const app = initializeApp(firebaseConfig);
export const database = getDatabase(app);
