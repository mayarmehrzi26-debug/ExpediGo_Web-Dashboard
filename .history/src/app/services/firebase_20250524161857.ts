import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database"; // Importer la base de données en temps réel
import { getFirestore } from "firebase/firestore";
import { getMessaging, isSupported } from "firebase/messaging";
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

// Initialiser Firebase
const firebaseApp = initializeApp(firebaseConfig);
const firebaseAuth = getAuth(firebaseApp); // Authentification
const firebasestore = getFirestore(firebaseApp); // Firestore
const realtimeDatabase = getDatabase(firebaseApp); // Realtime Database
const messaging;
if (typeof window !== 'undefined') {
  isSupported().then(supported => {
    if (supported) messaging = getMessaging(firebaseApp);
  });
}
// Exportations
export { firebaseApp, firebaseAuth, firebasestore, messaging, realtimeDatabase }; // Ajouter realtimeDatabase aux exportations

