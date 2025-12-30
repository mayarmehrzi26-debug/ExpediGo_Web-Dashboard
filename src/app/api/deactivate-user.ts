// pages/api/deactivate-user.ts
import admin from 'firebase-admin';
import type { NextApiRequest, NextApiResponse } from 'next';
import nodemailer from 'nodemailer';

// Initialisation Firebase Admin
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT as string);

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  });
}

// Configuration du transporteur email
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_SERVER_HOST,
  port: parseInt(process.env.EMAIL_SERVER_PORT || '587'),
  secure: process.env.EMAIL_SECURE === 'true',
  auth: {
    user: process.env.EMAIL_SERVER_USER,
    pass: process.env.EMAIL_SERVER_PASSWORD,
  },
});

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { email, clientName, reason, customMessage } = req.body;

    // Validation des données
    if (!email || !clientName || !reason) {
      return res.status(400).json({ 
        error: 'Email, client name and reason are required' 
      });
    }

    // 1. Désactivation du compte Firebase
    let authAction = { disabled: false, emailSent: false };
    
    try {
      const user = await admin.auth().getUserByEmail(email);
      await admin.auth().updateUser(user.uid, { disabled: true });
      authAction.disabled = true;
    } catch (error) {
      console.error('Firebase Auth error:', error);
      // Continue même si l'utilisateur n'existe pas
    }

    // 2. Envoi de l'email
    try {
      const mailOptions = {
        from: `"ExpediGo Support" <${process.env.EMAIL_FROM}>`,
        to: email,
        subject: 'Account Deactivation Notice',
        html: generateEmailTemplate(clientName, reason, customMessage),
      };

      await transporter.sendMail(mailOptions);
      authAction.emailSent = true;
    } catch (error) {
      console.error('Email sending error:', error);
      // Re-activer le compte si l'email échoue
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

    // 3. Journalisation dans Firestore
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
      // Ne pas bloquer le processus pour cette erreur
    }

    return res.status(200).json({ 
      success: true,
      actions: authAction,
      message: 'Account processed successfully' 
    });

  } catch (error) {
    console.error('Deactivation error:', error);
    return res.status(500).json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
}

// Fonction pour générer le template HTML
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