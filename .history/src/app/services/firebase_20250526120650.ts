import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { getFirestore } from "firebase/firestore";
import { getMessaging } from "firebase/messaging";

// Configuration Firebase
const firebaseConfig = {
  apiKey: "AIzaSyC9Kn09bQSAGnWnYLvueOYfRrO_QYOdyao",
  authDomain: "intigo-37c79.firebaseapp.com",
  projectId: "intigo-37c79",
  storageBucket: "intigo-37c79.appspot.com",
  messagingSenderId: "911106373842",
  appId: "1:911106373842:web:ec88f94e771b03d20f950b",
  measurementId: "G-SSZ95B9RYH",
};

// Initialize Firebase
const firebaseApp = initializeApp(firebaseConfig);
const firebaseAuth = getAuth(firebaseApp);
const firebasestore = getFirestore(firebaseApp);
const realtimeDatabase = getDatabase(firebaseApp);

// Only initialize messaging in client-side environment
let messaging;
if (typeof window !== 'undefined') {
  try {
    messaging = getMessaging(firebaseApp);
  } catch (err) {
    console.warn('Failed to initialize Firebase Messaging', err);
  }
}

export { firebaseApp, firebaseAuth, firebasestore, messaging, realtimeDatabase };
