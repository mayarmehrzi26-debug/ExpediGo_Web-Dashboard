import { doc, getDoc } from "firebase/firestore";
import { JWT } from 'google-auth-library';
import { firebasestore } from "./firebase";

const FCM_API_URL = `https://fcm.googleapis.com/v1/projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/messages:send`;

export const sendNotification = async (userId: string, title: string, body: string, data?: any) => {
  try {
    // 1. Get FCM token from Firestore
    const tokenDoc = await getDoc(doc(firebasestore, "fcmTokens", userId));
    if (!tokenDoc.exists()) {
      console.error('No FCM token found for user');
      return;
    }

    // 2. Send notification via FCM HTTP API
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/messages:send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${await getAccessToken()}`,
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
      throw new Error(`FCM error: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Notification error:', error);
    throw error;
  }
};

async function getAccessToken() {
  const client = new JWT({
    email: process.env.NEXT_PUBLIC_FIREBASE_CLIENT_EMAIL,
    key: process.env.NEXT_PUBLIC_FIREBASE_SERVICE_ACCOUNT_KEY?.replace(/\\n/g, '\n'),
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  });
  
  const { token } = await client.getAccessToken();
  return token;
}