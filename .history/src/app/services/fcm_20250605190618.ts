import { JWT } from 'google-auth-library';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { firebasestore } from './firebase';

// Chemin vers votre fichier JSON de compte de service
const serviceAccount = require('./service-account.json');

export const sendFCMNotification = async (
  userId: string,
  title: string,
  body: string,
  data?: Record<string, string>
) => {
  try {
    // 1. Récupérer le token FCM de l'utilisateur
    const userDoc = await getDoc(doc(firebasestore, 'users', userId));
    const fcmToken = userDoc.data()?.fcmToken;

    if (!fcmToken) {
      console.error('Aucun token FCM trouvé pour cet utilisateur');
      return false;
    }

    // 2. Authentification avec le compte de service
    const client = new JWT({
      email: serviceAccount.client_email,
      key: serviceAccount.private_key,
      scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
    });

    const accessToken = await client.getAccessToken();

    // 3. Envoyer la notification via FCM v1
    const response = await fetch(
      `https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken.token}`,
        },
        body: JSON.stringify({
          message: {
            token: fcmToken,
            notification: {
              title,
              body,
            },
            data: {
              ...data,
              type: 'withdrawal_update',
              click_action: 'FLUTTER_NOTIFICATION_CLICK',
            },
          },
        }),
      }
    );

    if (!response.ok) {
      const error = await response.json();
      console.error('Erreur FCM:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Erreur:', error);
    return false;
  }
};