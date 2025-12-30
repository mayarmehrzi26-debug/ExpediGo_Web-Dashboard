import { doc, getDoc } from "firebase/firestore";
import { getMessaging, isSupported } from "firebase/messaging";
import { firebasestore } from "./firebase";

export const sendNotification = async (userId: string, title: string, body: string, data?: any) => {
  try {
    // Check if messaging is supported
    const isSupportedBrowser = await isSupported();
    if (!isSupportedBrowser) {
      console.warn('Firebase Messaging not supported in this browser');
      return;
    }

    // Get FCM token from Firestore
    const tokenDoc = await getDoc(doc(firebasestore, "fcmTokens", userId));
    if (!tokenDoc.exists() || !tokenDoc.data()?.token) {
      console.warn('No FCM token found for user');
      return;
    }

    const token = tokenDoc.data().token;
    const messaging = getMessaging();

    // Use the Firebase SDK directly to send messages
    const message = {
      token,
      notification: { title, body },
      data: data || {}
    };

    // This requires proper backend implementation (see next section)
    await fetch('/api/send-notification', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userId,
        title,
        body,
        data
      })
    });
    
    console.log('Notification sent successfully');
  } catch (error) {
    console.error('Error sending notification:', error);
  }
};