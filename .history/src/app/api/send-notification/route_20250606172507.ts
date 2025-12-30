import { doc, getDoc } from 'firebase/firestore';
import { JWT } from 'google-auth-library';
import { NextResponse } from 'next/server';
import { firebasestore } from '../../services/firebase';

// Helper function to safely parse the service account
function getServiceAccount() {
  try {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
      throw new Error('FIREBASE_SERVICE_ACCOUNT environment variable is missing');
    }

    // First try parsing directly (in case it's already valid JSON)
    try {
      return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    } catch (e) {
      // If direct parse fails, try cleaning the string
      const cleanedJson = process.env.FIREBASE_SERVICE_ACCOUNT
        .replace(/\\\\n/g, '\n')      // Unescape newlines
        .replace(/\\"/g, '"')        // Unescape quotes
        .replace(/^['"]|['"]$/g, ''); // Remove surrounding quotes if present

      return JSON.parse(cleanedJson);
    }
  } catch (error) {
    console.error('Failed to parse FIREBASE_SERVICE_ACCOUNT:', error);
    throw new Error('Invalid Firebase service account configuration');
  }
}

const serviceAccount = getServiceAccount();

export async function POST(request: Request) {
    console.log('Notification request received');
  try {
    // Rest of your existing POST function remains the same
    const { userId, title, body, data } = await request.json();
    const body = await request.json();
    console.log('Request body:', JSON.stringify(body, null, 2));
    // Get user's FCM token
    const userDoc = await getDoc(doc(firebasestore, 'users', userId));
    const fcmToken = userDoc.data()?.fcmToken;

    if (!fcmToken) {
      return NextResponse.json(
        { error: 'No FCM token found for user' },
        { status: 400 }
      );
    }

    // Authenticate with Firebase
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

    // Send notification via FCM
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
      return NextResponse.json(
        { error: 'Failed to send notification' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Notification error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}