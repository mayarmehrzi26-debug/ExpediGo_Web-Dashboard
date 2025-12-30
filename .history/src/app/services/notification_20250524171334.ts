import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { getToken, onMessage } from "firebase/messaging";
import { firebasestore, messaging } from "./firebase";

// Demande la permission et récupère le token FCM
export const requestForToken = async (userId: string) => {
  try {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      const currentToken = await getToken(messaging, {
        vapidKey: "BCxfvHxw0FeS7JR5CWg9lslROXaJ2eiViq2YrYgDVNiGT5Ry1-Kc9-S6ZgLvWyNMdYvu8bHdVPC6cAplSuSO0lQ" // Remplacez par votre clé VAPID
      });
      if (currentToken) {
        console.log('Token FCM:', currentToken);
        // Enregistrez le token dans Firestore associé à l'utilisateur
        await saveTokenToFirestore(userId, currentToken);
        return currentToken;
      }
    }
  } catch (error) {
    console.error('Erreur lors de la récupération du token:', error);
  }
  return null;
};

// Enregistre le token dans Firestore
const saveTokenToFirestore = async (userId: string, token: string) => {
  try {
    await setDoc(doc(firebasestore, "fcmTokens", userId), {
      token: token,
      createdAt: serverTimestamp()
    });
  } catch (error) {
    console.error("Erreur lors de l'enregistrement du token:", error);
  }
};

// Envoie une notification à un utilisateur spécifique
export const sendNotificationToUser = async (userId: string, title: string, body: string) => {
  try {
    // Récupérer le token FCM de l'utilisateur depuis Firestore
    const tokenDoc = await getDoc(doc(firebasestore, "fcmTokens", userId));
    
    if (tokenDoc.exists()) {
      const token = tokenDoc.data().token;
      const response = await fetch('https://fcm.googleapis.com/fcm/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'key=VOTRE_CLE_SERVEUR' // Remplacez par votre clé serveur Firebase
        },
        body: JSON.stringify({
          to: token,
          notification: {
            title: title,
            body: body
          },
          data: {
            click_action: 'FLUTTER_NOTIFICATION_CLICK',
            type: 'withdrawal_update'
          }
        })
      });
      
      if (!response.ok) {
        throw new Error('Échec de l\'envoi de la notification');
      }
      
      return await response.json();
    } else {
      console.warn("Aucun token FCM trouvé pour cet utilisateur");
      return null;
    }
  } catch (error) {
    console.error("Erreur lors de l'envoi de la notification:", error);
    throw error;
  }
};

// Écoute les messages en foreground
export const onMessageListener = () =>
  new Promise((resolve) => {
    onMessage(messaging, (payload) => {
      resolve(payload);
    });
  });