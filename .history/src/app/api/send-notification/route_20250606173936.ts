// src/app/api/send-notification/route.ts
import { initializeApp, cert } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { getFirestore } from 'firebase-admin/firestore';
import { NextResponse } from 'next/server';

// Initialisation Firebase Admin
const serviceAccount = JSON.parse(
  process.env.FIREBASE_SERVICE_ACCOUNT!.replace(/\\n/g, '\n')
);

if (!global.firebaseAdminApp) {
  global.firebaseAdminApp = initializeApp({
    credential: cert(serviceAccount),
    databaseURL: `https://${serviceAccount.project_id}.firebaseio.com`
  });
}

const messaging = getMessaging();
const firestore = getFirestore();

export async function POST(request: Request) {
  try {
    const { userId, title, body, data } = await request.json();

    // 1. Récupérer le token FCM de l'utilisateur
    const userDoc = await firestore.doc(`users/${userId}`).get();
    const fcmToken = userDoc.data()?.fcmToken;

    if (!fcmToken) {
      return NextResponse.json(
        { error: 'No FCM token found for user' },
        { status: 400 }
      );
    }

    // 2. Envoyer la notification
    const message = {
      token: fcmToken,
      notification: { title, body },
      data: {
        ...data,
        click_action: 'FLUTTER_NOTIFICATION_CLICK', // Compatible avec React Native
      },
      android: {
        priority: 'high',
        notification: {
          sound: 'default',
          clickAction: 'OPEN_APP' // Action quand on clique
        }
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
            badge: 1
          }
        }
      }
    };

    const response = await messaging.send(message);
    
    return NextResponse.json({ 
      success: true,
      messageId: response 
    });

  } catch (error) {
    console.error('Notification error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Déclaration pour TypeScript
declare global {
  var firebaseAdminApp: any;
}