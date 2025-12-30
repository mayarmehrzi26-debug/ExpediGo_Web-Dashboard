import { messaging } from "./firebase";
import { getToken, onMessage } from "firebase/messaging";

// Clé publique de votre application Firebase (remplacez par la vôtre)
const VAPID_KEY = "VOTRE_CLE_PUBLIQUE_VAPID";

// Demande la permission et récupère le token FCM
export const requestNotificationPermission = async (): Promise<string | null> => {
  try {
    const messagingInstance = await messaging;
    if (!messagingInstance) {
      console.warn('Messaging not supported');
      return null;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      const token = await getToken(messagingInstance, { vapidKey: VAPID_KEY });
      return token;
    }
    return null;
  } catch (error) {
    console.error('Error getting notification permission:', error);
    return null;
  }
};

// Écoute les messages entrants
export const setupMessageListener = async () => {
  const messagingInstance = await messaging;
  if (!messagingInstance) return;

  onMessage(messagingInstance, (payload) => {
    console.log('Message received:', payload);
    // Afficher la notification
    if (payload.notification) {
      new Notification(payload.notification.title || '', {
        body: payload.notification.body,
        icon: payload.notification.icon || '/logo.png'
      });
    }
  });
};