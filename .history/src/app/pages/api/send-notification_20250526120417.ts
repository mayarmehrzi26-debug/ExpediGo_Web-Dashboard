import admin from 'firebase-admin';
import { NextApiRequest, NextApiResponse } from 'next';

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
    })
  });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { userId, title, body, data } = req.body;

  try {
    // Get user's FCM token from Firestore
    const tokenDoc = await admin.firestore().collection('fcmTokens').doc(userId).get();
    if (!tokenDoc.exists) {
      return res.status(404).json({ error: 'User token not found' });
    }

    const token = tokenDoc.data()?.token;
    if (!token) {
      return res.status(400).json({ error: 'No FCM token available' });
    }

    // Send notification
    await admin.messaging().send({
      token,
      notification: { title, body },
      data: data || {}
    });

    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Notification error:', error);
    res.status(500).json({ error: 'Failed to send notification' });
  }
}