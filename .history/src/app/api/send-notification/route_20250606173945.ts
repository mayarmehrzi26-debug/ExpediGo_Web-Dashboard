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
    // Parse and validate request body
    const requestBody = await request.json();
    console.log('Request body:', JSON.stringify(requestBody, null, 2));

    const { userId, title, body, data } = requestBody;
    
    // Validate required fields
    if (!userId || !title || !body) {
      console.error('Missing required fields');
      return NextResponse.json(
        { error: 'Missing required fields (userId, title, body)' },
        { status: 400 }
      );
    }

    // Get user's FCM token
    console.log(`Fetching user document for userId: ${userId}`);
    const userDoc = await getDoc(doc(firebasestore, 'users', userId));
    
    if (!userDoc.exists()) {
      console.error('User document not found');
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    const fcmToken = userDoc.data()?.fcmToken;
    console.log('FCM token found:', fcmToken ? '***masked***' : 'null');

    if (!fcmToken) {
      return NextResponse.json(
        { error: 'No FCM token found for user' },
        { status: 400 }
      );
    }

    // Authenticate with Firebase
    console.log('Authenticating with Firebase...');
    const client = new JWT({
      email: serviceAccount.client_email,
      key: serviceAccount.private_key,
      scopes: ['https://www.googleapis.com/auth/firebase.messaging'],
    });

    const accessToken = await client.getAccessToken();
    console.log('Access token retrieved:', accessToken.token ? '***masked***' : 'null');

    if (!accessToken.token) {
      return NextResponse.json(
        { error: 'Failed to get access token' },
        { status: 500 }
      );
    }

    // Prepare FCM message
    const fcmMessage = {
      message: {
        token: fcmToken,
        notification: { title, body },
        data: {
          ...(data || {}),
          click_action: 'FLUTTER_NOTIFICATION_CLICK',
        },
        android: { priority: 'high' },
        apns: { headers: { 'apns-priority': '10' } },
      },
    };

    console.log('Sending FCM message:', JSON.stringify(fcmMessage, null, 2));
    
    // Send notification via FCM
    const fcmEndpoint = `https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`;
    const fcmResponse = await fetch(fcmEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken.token}`,
      },
      body: JSON.stringify(fcmMessage),
    });

    const fcmResponseData = await fcmResponse.json();
    console.log('FCM response:', fcmResponseData);

    if (!fcmResponse.ok) {
      console.error('FCM error:', fcmResponseData);
      return NextResponse.json(
        { 
          error: 'Failed to send notification',
          details: fcmResponseData.error || 'Unknown error'
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ 
      success: true,
      messageId: fcmResponseData.name 
    });
    
  } catch (error) {
    console.error('Notification error:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error',
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    );
  }
}