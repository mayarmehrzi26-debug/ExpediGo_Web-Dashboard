import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database"; // Importer la base de données en temps réel
import { getFirestore } from "firebase/firestore";
import { getMessaging,isSupported } from "firebase/messaging";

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
let messaging: ReturnType<typeof getMessaging> | null = null;
const initMessaging = async () => {
  try {
    if (await isSupported()) {
      messaging = getMessaging(firebaseApp);
    }
  } catch (err) {
    console.error("Firebase Messaging initialization error", err);
  }
};

if (typeof window !== 'undefined') {
  initMessaging();
}
// Exportations
export { firebaseApp, firebaseAuth, firebasestore, realtimeDatabase,messaging  }; // Ajouter realtimeDatabase aux exportations
