// services/firebase.ts
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { getFirestore } from "firebase/firestore";
import { getMessaging, isSupported, getToken } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyC9Kn09bQSAGnWnYLvueOYfRrO_QYOdyao",
  authDomain: "intigo-37c79.firebaseapp.com",
  projectId: "intigo-37c79",
  storageBucket: "intigo-37c79.appspot.com",
  messagingSenderId: "911106373842",
  appId: "1:911106373842:web:ec88f94e771b03d20f950b",
  measurementId: "G-SSZ95B9RYH",
};

const firebaseApp = initializeApp(firebaseConfig);
const firebaseAuth = getAuth(firebaseApp);
const firebasestore = getFirestore(firebaseApp);
const realtimeDatabase = getDatabase(firebaseApp);

// Fonction pour initialiser FCM
const initializeFCM = async () => {
  const isSupportedBrowser = await isSupported();
  if (isSupportedBrowser) {
    const messaging = getMessaging(firebaseApp);
    return messaging;
  }
  return null;
};

export { 
  firebaseApp, 
  firebaseAuth, 
  firebasestore, 
  initializeFCM,
  realtimeDatabase 
};