import { NextResponse } from 'next/server';
import { JWT } from 'google-auth-library';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import { firebasestore } from '../../../services/firebase';
import serviceAccount from '../../../services/service-account.json' assert { type: 'json' };

export async function POST(req: Request) {
  try {
    const { userId, title, body, data } = await req.json();

    // Validation
    if (!userId || !title || !body) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Récupérer le token FCM
    const userDoc = await getDoc(doc(firebasestore, 'users', userId));
    const fcmToken = userDoc.data()?.fcmToken;

    if (!fcmToken) {
      return NextResponse.json(
        { error: 'No FCM token found for user' },
        { status: 400 }
      );
    }

    // Authentification
    const client = new JWT({
      email: serviceAccount.client_email,
      key: serviceAccount.private_key,
      scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
    });

    const accessToken = await client.getAccessToken();

    if (!accessToken.token) {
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

    const responseData = await fcmResponse.json();

    if (!fcmResponse.ok) {
      console.error('FCM Error:', responseData);
      return NextResponse.json(
        { error: 'FCM API error', details: responseData },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Server Error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}