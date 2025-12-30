// services/fcm.ts
import { JWT } from 'google-auth-library';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { firebasestore } from './firebase';

// Import dynamique pour éviter les problèmes côté client
let serviceAccount: any;
if (typeof window === 'undefined') {
  serviceAccount = require('./service-account.json');
}

export const sendFCMNotification = async (
  userId: string,
  title: string,
  body: string,
  data?: Record<string, string>
) => {
  // Ne pas exécuter côté client
  if (typeof window !== 'undefined') {
    console.warn('sendFCMNotification ne peut pas être appelé côté client');
    return { success: false, error: 'Client-side execution not allowed' };
  }
  try {
    // 1. Récupérer le token FCM de l'utilisateur
    console.log(`[FCM] Récupération du token FCM pour l'utilisateur ${userId}`);
    const userDoc = await getDoc(doc(firebasestore, 'users', userId));
    
    if (!userDoc.exists()) {
      console.error('[FCM] Document utilisateur non trouvé');
      return { success: false, error: 'User document not found' };
    }

    const fcmToken = userDoc.data()?.fcmToken;
    console.log(`[FCM] Token FCM récupéré: ${fcmToken ? '***masqué***' : 'non trouvé'}`);

    if (!fcmToken) {
      console.error('[FCM] Aucun token FCM trouvé pour cet utilisateur');
      return { success: false, error: 'No FCM token found' };
    }

    // 2. Authentification avec le compte de service
    console.log('[FCM] Authentification avec le compte de service');
    const client = new JWT({
      email: serviceAccount.client_email,
      key: serviceAccount.private_key,
      scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
    });

    const accessToken = await client.getAccessToken();
    console.log('[FCM] Jeton d\'accès obtenu avec succès');

    // 3. Préparation du message
    const message = {
      token: fcmToken,
      notification: { title, body },
      data: {
        ...data,
        type: 'withdrawal_update',
        click_action: 'FLUTTER_NOTIFICATION_CLICK',
      },
    };

    console.log('[FCM] Envoi du message:', JSON.stringify(message, null, 2));

    // 4. Envoi de la notification
    const response = await fetch(
      `https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken.token}`,
        },
        body: JSON.stringify({ message }),
      }
    );

    const responseData = await response.json();
    console.log('[FCM] Réponse du serveur FCM:', JSON.stringify(responseData, null, 2));

    if (!response.ok) {
      console.error('[FCM] Erreur lors de l\'envoi:', responseData.error);
      return { success: false, error: responseData.error };
    }

    console.log('[FCM] Notification envoyée avec succès');
    return { success: true, response: responseData };
  } catch (error) {
    console.error('[FCM] Erreur:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
};