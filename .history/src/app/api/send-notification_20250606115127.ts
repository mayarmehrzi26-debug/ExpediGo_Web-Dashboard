import { NextResponse } from 'next/server';
import { JWT } from 'google-auth-library';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { firebasestore } from '@/services/firebase';

// Solution pour l'import du service account
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}');

export async function POST(req: Request) {
  // Validation des données
  if (!serviceAccount.client_email) {
    return NextResponse.json(
      { error: 'Service account not configured' },
      { status: 500 }
    );
  }

  try {
    const { userId, title, body, data } = await req.json();

    // Validation des champs obligatoires
    if (!userId || !title || !body) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Récupération du token FCM
    const userDoc = await getDoc(doc(firebasestore, 'users', userId));
    if (!userDoc.exists()) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    const fcmToken = userDoc.data()?.fcmToken;
    if (!fcmToken) {
      return NextResponse.json(
        { error: 'FCM token not found for user' },
        { status: 400 }
      );
    }

    // Configuration du client JWT
    const client = new JWT({
      email: serviceAccount.client_email,
      key: serviceAccount.private_key,
      scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
    });

    // Obtention du token d'accès
    const tokens = await client.authorize();
    if (!tokens.access_token) {
      return NextResponse.json(
        { error: 'Failed to get access token' },
        { status: 500 }
      );
    }

    // Envoi de la notification
    const fcmResponse = await fetch(
      `https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokens.access_token}`,
        },
        body: JSON.stringify({
          message: {
            token: fcmToken,
            notification: {
              title,
              body,
            },
            data: {
              ...(data || {}),
              type: 'withdrawal_update',
              click_action: 'FLUTTER_NOTIFICATION_CLICK',
            },
          },
        }),
      }
    );

    if (!fcmResponse.ok) {
      const errorData = await fcmResponse.json();
      console.error('FCM API Error:', errorData);
      return NextResponse.json(
        { error: 'FCM API error', details: errorData },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}