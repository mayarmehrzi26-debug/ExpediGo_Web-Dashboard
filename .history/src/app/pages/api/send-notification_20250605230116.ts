// pages/api/send-notification.ts
import { NextApiRequest, NextApiResponse } from 'next';
import { JWT } from 'google-auth-library';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { firebasestore } from '../../services/firebase';

import serviceAccount from '../../services/service-account.json' assert { type: 'json' };
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { userId, title, body, data } = req.body;

  try {
    const userDoc = await getDoc(doc(firebasestore, 'users', userId));
    const fcmToken = userDoc.data()?.fcmToken;

    if (!fcmToken) {
      return res.status(400).json({ error: 'No FCM token found' });
    }

    const client = new JWT({
      email: serviceAccount.client_email,
      key: serviceAccount.private_key,
      scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
    });

    const accessToken = await client.getAccessToken();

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
            notification: { title, body },
            data: {
              ...data,
              type: 'withdrawal_update',
              click_action: 'FLUTTER_NOTIFICATION_CLICK',
            },
          },
        }),
      }
    );

    const responseData = await response.json();
    
    if (!response.ok) {
      return res.status(400).json({ error: responseData.error });
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}