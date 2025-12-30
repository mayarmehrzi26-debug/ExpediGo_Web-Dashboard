// src/app/api/deactivate-user/route.ts
import admin from 'firebase-admin';
import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

// Initialize Firebase Admin
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT as string);

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  });
}

// Email transporter configuration
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_SERVER_HOST,
  port: parseInt(process.env.EMAIL_SERVER_PORT || '587'),
  secure: process.env.EMAIL_SECURE === 'true', // true for 465, false for other ports
  auth: {
    user: process.env.EMAIL_SERVER_USER,
    pass: process.env.EMAIL_SERVER_PASSWORD,
  },
pool: true,
  maxConnections: 1, // Limit connections to prevent rate limiting
  maxMessages: 5, // Max messages per connection
  rateDelta: 5000, // Time window for rate limiting
  rateLimit: 5, // Max messages in rateDelta
  // Better error handling
  logger: true,
  debug: true,
  tls: {
    // Do not fail on invalid certs
    rejectUnauthorized: false
  }
});
transporter.verify(function(error, success) {
  if (error) {
    console.error('SMTP connection error:', error);
  } else {
    console.log('SMTP server is ready to take our messages');
  }
});
export async function POST(request: Request) {
  try {
    const { email, clientName, reason, customMessage } = await request.json();

    // Validate input
    if (!email || !clientName || !reason) {
      return NextResponse.json(
        { error: 'Email, client name and reason are required' },
        { status: 400 }
      );
    }

    // 1. Deactivate Firebase account
    let authAction = { disabled: false, emailSent: false };
    
    try {
      const user = await admin.auth().getUserByEmail(email);
      await admin.auth().updateUser(user.uid, { disabled: true });
      authAction.disabled = true;
    } catch (error) {
      console.error('Firebase Auth error:', error);
      // Continue even if user doesn't exist
    }

    // 2. Send email notification
    try {
  const mailOptions = {
    from: `"ExpediGo Support" <${process.env.EMAIL_FROM}>`,
    to: email,
    subject: 'Account Deactivation Notice',
    html: generateEmailTemplate(clientName, reason, customMessage),
  };
 const sendMailWithRetry = async (attempt = 1): Promise<any> => {
    try {
      return await transporter.sendMail(mailOptions);
    } catch (error) {
      if (attempt >= 3) throw error;
      console.log(`Email send attempt ${attempt} failed, retrying...`);
      await new Promise(resolve => setTimeout(resolve, 2000 * attempt)); // Exponential backoff
      return sendMailWithRetry(attempt + 1);
    }
  };
   await sendMailWithRetry();
  authAction.emailSent = true;
} catch (error) {
  console.error('Email sending error:', error);
  // Don't re-enable account if email fails - just log the error
  await admin.firestore().collection('email_errors').add({
    email,
    error: error instanceof Error ? error.message : 'Unknown error',
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
  // Continue with deactivation even if email fails
  // throw new Error('Failed to send notification email'); // Remove this line
},
      await transporter.sendMail(mailOptions);
      authAction.emailSent = true;
    } catch (error) {
      console.error('Email sending error:', error);
      // Re-enable account if email fails
      if (authAction.disabled) {
        try {
          const user = await admin.auth().getUserByEmail(email);
          await admin.auth().updateUser(user.uid, { disabled: false });
        } catch (reauthError) {
          console.error('Reactivation failed:', reauthError);
        }
      }
      throw new Error('Failed to send notification email');
    }

    // 3. Log to Firestore
    try {
      await admin.firestore().collection('account_actions').add({
        action: 'deactivation',
        email,
        clientName,
        reason,
        customMessage,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        success: true,
      });
    } catch (firestoreError) {
      console.error('Firestore logging error:', firestoreError);
    }

    return NextResponse.json({ 
      success: true,
      actions: authAction,
      message: 'Account processed successfully' 
    });

  } catch (error) {
    console.error('Deactivation error:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    );
  }
}

function generateEmailTemplate(name: string, reason: string, customMessage?: string) {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #4A0072; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { padding: 20px; background: #f9f9f9; border-radius: 0 0 8px 8px; }
        .reason-box { background: #fff; border-left: 4px solid #e74c3c; padding: 15px; margin: 15px 0; }
        .button { display: inline-block; background: #4A0072; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px; }
        .footer { margin-top: 20px; font-size: 12px; color: #777; text-align: center; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>ExpediGo</h1>
          <p>Account Deactivation Notice</p>
        </div>
        
        <div class="content">
          <h2>Hello ${name},</h2>
          <p>Your account has been temporarily deactivated for the following reason:</p>
          
          <div class="reason-box">
            <h3>Deactivation Reason</h3>
            <p>${reason}</p>
            ${customMessage ? `<p><strong>Additional Information:</strong> ${customMessage}</p>` : ''}
          </div>
          
          <p>If you believe this is an error, please contact our support team:</p>
          <a href="mailto:support@expedigo.com" class="button">Contact Support</a>
          
          <div class="footer">
            <p>This is an automated message. Please do not reply to this email.</p>
            <p>&copy; ${new Date().getFullYear()} ExpediGo. All rights reserved.</p>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
}