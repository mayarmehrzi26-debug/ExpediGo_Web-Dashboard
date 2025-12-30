import { getFirestore, doc, getDoc } from "firebase/firestore";
import { firebasestore,requirerequire } from "./firebase";

export const sendNotification = async (
  userId: string,
  title: string,
  body: string,
  data?: Record<string, string>
): Promise<boolean> => {
  try {
    // Récupérer le token FCM de l'utilisateur depuis Firestore
    const userDoc = await getDoc(doc(firebasestore, "users", userId));
    const fcmToken = userDoc.data()?.fcmToken;

    if (!fcmToken) {
      console.warn("Aucun token FCM trouvé pour cet utilisateur");
      return false;
    }

    // Envoyer la notification via l'API FCM
    const response = await fetch('https://fcm.googleapis.com/v1/projects/intigo-37c79/messages:send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${await getAccessToken()}`
      },
      body: JSON.stringify({
        message: {
          token: fcmToken,
          notification: {
            title,
            body
          },
          data: {
            ...data,
            click_action: "FLUTTER_NOTIFICATION_CLICK",
            type: "withdrawal_update"
          }
        }
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error("Échec de l'envoi de la notification:", errorData);
      return false;
    }

    return true;
  } catch (error) {
    console.error("Erreur lors de l'envoi de la notification:", error);
    return false;
  }
};

// Fonction pour obtenir le token d'accès OAuth2
const getAccessToken = async (): Promise<string> => {
  const serviceAccount = require('./serviceAccountKey.json'); // À sécuriser
  const { google } = require('googleapis');
  
  const jwtClient = new google.auth.JWT(
    serviceAccount.client_email,
    null,
    serviceAccount.private_key,
    ['https://www.googleapis.com/auth/firebase.messaging'],
    null
  );

  const tokens = await jwtClient.authorize();
  return tokens.access_token;
};