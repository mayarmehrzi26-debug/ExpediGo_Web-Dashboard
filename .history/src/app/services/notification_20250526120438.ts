import { doc, getDoc } from "firebase/firestore";
import { JWT } from 'google-auth-library';
import { firebasestore } from "./firebase";

const FCM_API_URL = `https://fcm.googleapis.com/v1/projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/messages:send`;

export const sendNotification = async (
  userId: string,
  title: string,
  body: string,
  data: any = {}
) => {
  try {
    const response = await fetch('/api/send-notification', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userId,
        title,
        body,
        data
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to send notification');
    }

    return await response.json();
  } catch (error) {
    console.error('Error sending notification:', error);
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