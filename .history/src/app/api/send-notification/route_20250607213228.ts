import { doc,query,where, getDoc,orderBy,getDocs, setDoc, collection, serverTimestamp, arrayUnion, updateDoc } from 'firebase/firestore';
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
    const { userId, title, body, data } = await request.json();
    console.log('Request body:', { userId, title, body, data });

    // Validation des données
    if (!userId || typeof userId !== 'string') {
      return NextResponse.json(
        { error: 'Invalid user ID format' },
        { status: 400 }
      );
    }

    // Récupérer le document utilisateur
    const userDoc = await getDoc(doc(firebasestore, 'users', userId));
    if (!userDoc.exists()) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Enregistrer la notification dans la collection globale 'notifications'
    const globalNotificationRef = doc(collection(firebasestore, 'notifications'));
    const notificationData = {
      title,
      body,
      data,
      userIds: [userId], // Liste des utilisateurs concernés
      readBy: [], // Liste des utilisateurs qui ont lu la notification
      createdAt: serverTimestamp(),
    };
    await setDoc(globalNotificationRef, notificationData);

    // Enregistrer également la notification dans la sous-collection de l'utilisateur
    const userNotificationRef = doc(collection(firebasestore, `users/${userId}/notifications`));
    await setDoc(userNotificationRef, {
      title,
      body,
      data,
      read: false,
      globalNotificationId: globalNotificationRef.id, // Référence à la notification globale
      timestamp: serverTimestamp(),
    });

    // Vérifier le type de token
    const pushToken = userDoc.data()?.fcmToken;
    if (!pushToken) {
      return NextResponse.json(
        { error: 'No push token found for user' },
        { status: 400 }
      );
    }

    // Détecter le type de token
    const isExpoToken = pushToken.startsWith('ExponentPushToken');
    
    if (isExpoToken) {
      // Envoyer via le service Expo
      const expoResponse = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([{
          to: pushToken,
          title,
          body,
          data,
          sound: 'default',
        }]),
      });

      const expoResponseData = await expoResponse.json();
      console.log('Expo response:', expoResponseData);

      if (!expoResponse.ok) {
        return NextResponse.json(
          { error: 'Failed to send Expo notification', details: expoResponseData },
          { status: 400 }
        );
      }

      return NextResponse.json({ success: true });
    } else {
      // Envoyer via FCM (votre code existant)
      const client = new JWT({
        email: serviceAccount.client_email,
        key: serviceAccount.private_key,
        scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
      });

      const accessToken = await client.getAccessToken();
      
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
              token: pushToken,
              notification: { title, body },
              data,
              android: { priority: 'high' },
              apns: { headers: { 'apns-priority': '10' } },
            },
          }),
        }
      );

      const fcmResponseData = await fcmResponse.json();
      if (!fcmResponse.ok) {
        return NextResponse.json(
          { error: 'Failed to send FCM notification', details: fcmResponseData },
          { status: 400 }
        );
      }

      return NextResponse.json({ success: true });
    }
  } catch (error) {
    console.error('Notification error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Fonction pour récupérer les notifications d'un utilisateur (à utiliser côté client)
export async function getUserNotifications(userId: string) {
  try {
    const notificationsRef = collection(firebasestore, 'notifications');
    const q = query(
      notificationsRef,
      where('userIds', 'array-contains', userId),
      orderBy('createdAt', 'desc')
    );

    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate() || new Date()
    }));
  } catch (error) {
    console.error('Error getting notifications:', error);
    return [];
  }
}

// Fonction pour marquer une notification comme lue (à utiliser côté client)
export async function markNotificationAsRead(notificationId: string, userId: string) {
  try {
    const notificationRef = doc(firebasestore, 'notifications', notificationId);
    await updateDoc(notificationRef, {
      readBy: arrayUnion(userId)
    });

    // Mettre à jour également dans la sous-collection de l'utilisateur
    const userNotificationsRef = collection(firebasestore, `users/${userId}/notifications`);
    const q = query(userNotificationsRef, where('globalNotificationId', '==', notificationId));
    const querySnapshot = await getDocs(q);
    
    if (!querySnapshot.empty) {
      const userNotificationDoc = querySnapshot.docs[0];
      await updateDoc(userNotificationDoc.ref, {
        read: true
      });
    }
  } catch (error) {
    console.error('Error marking notification as read:', error);
  }
}