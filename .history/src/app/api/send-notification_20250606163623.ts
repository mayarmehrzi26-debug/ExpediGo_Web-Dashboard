import { NextApiRequest, NextApiResponse } from 'next';
import { JWT } from 'google-auth-library';
import { doc, getDoc } from 'firebase/firestore';
import { firebasestore } from '../../services/firebase';

const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT!);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { userId, title, body, data } = req.body;

    // Récupérer le token FCM de l'utilisateur
    const userDoc = await getDoc(doc(firebasestore, 'users', userId));
    const fcmToken = userDoc.data()?.fcmToken;

    if (!fcmToken) {
      return res.status(400).json({ error: 'No FCM token found for user' });
    }

    // Authentification avec Firebase
    const client = new JWT({
      email: serviceAccount.client_email,
      key: serviceAccount.private_key.replace(/\\n/g, '\n'),
      scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
    });

    const accessToken = await client.getAccessToken();

    if (!accessToken.token) {
      return res.status(500).json({ error: 'Failed to get access token' });
    }

    // Envoi de la notification via FCM
    const fcmResponse = await fetch(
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
            notification: { title, body },
            data: {
              ...data,
              click_action: 'FLUTTER_NOTIFICATION_CLICK',
            },
            android: { priority: 'high' },
            apns: { headers: { 'apns-priority': '10' } },
          },
        }),
      }
    );

    if (!fcmResponse.ok) {
      const error = await fcmResponse.json();
      console.error('FCM error:', error);
      return res.status(400).json({ error: 'Failed to send notification' });
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Notification error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}