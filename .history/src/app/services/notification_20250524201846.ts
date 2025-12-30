import { getMessaging } from "firebase/messaging";
import { firebasestore } from "./firebase";
import { doc, getDoc } from "firebase/firestore";
import { JWT } from 'google-auth-library';

const FCM_API_URL = `https://fcm.googleapis.com/v1/projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/messages:send`;

export const sendNotification = async (userId: string, title: string, body: string, data?: any) => {
  try {
    // 1. Authentification
    const client = new JWT({
      email: process.env.NEXT_PUBLIC_FIREBASE_CLIENT_EMAIL,
      key: process.env.NEXT_PUBLIC_FIREBASE_SERVICE_ACCOUNT_KEY?.replace(/\\n/g, '\n'),
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    });

    const accessToken = await client.getAccessToken();

    // 2. Récupérer le token FCM
    const tokenDoc = await getDoc(doc(firebasestore, "fcmTokens", userId));
    if (!tokenDoc.exists()) {
      console.error('Aucun token FCM trouvé pour cet utilisateur');
      return;
    }

    // 3. Envoi de la notification
    const response = await fetch(FCM_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken.token}`,
      },
      body: JSON.stringify({
        message: {
          token: tokenDoc.data().token,
          notification: { title, body },
          data: data || {}
        }
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Erreur FCM:', errorData);
      throw new Error(`Erreur FCM: ${response.statusText}`);
    }

    console.log('Notification envoyée avec succès');
    return await response.json();
  } catch (error) {
    console.error('Erreur complète:', error);
    throw error;
  }
};