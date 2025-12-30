import { getMessaging } from "firebase/messaging";
import { firebasestore, messaging } from "./firebase";
import { doc, getDoc } from "firebase/firestore";

// Configuration FCM v1
const FCM_API_URL = 'https://fcm.googleapis.com/v1/projects/intigo-37c79/messages:send';
const SERVICE_ACCOUNT_KEY = process.env.NEXT_PUBLIC_FIREBASE_SERVICE_ACCOUNT_KEY;

// Récupérer le token d'accès pour FCM v1
const getAccessToken = async () => {
  if (!SERVICE_ACCOUNT_KEY) {
    throw new Error('Service account key is missing');
  }
  
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${SERVICE_ACCOUNT_KEY}`,
  });

  const data = await response.json();
  return data.access_token;
};

// Envoyer une notification avec FCM v1
export const sendNotification = async (userId: string, title: string, body: string, data?: any) => {
  try {
    if (!messaging) {
      console.warn('Messaging not initialized');
      return;
    }

    // Récupérer le token FCM de l'utilisateur
    const tokenDoc = await getDoc(doc(firebasestore, "fcmTokens", userId));
    if (!tokenDoc.exists()) {
      console.warn('No FCM token found for user:', userId);
      return;
    }

    const token = tokenDoc.data().token;
    const accessToken = await getAccessToken();

    const message = {
      message: {
        token: token,
        notification: {
          title: title,
          body: body,
        },
        data: data || {},
      },
    };

    const response = await fetch(FCM_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
      body: JSON.stringify(message),
    });

    if (!response.ok) {
      throw new Error(`Failed to send notification: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error sending notification:', error);
    throw error;
  }
};