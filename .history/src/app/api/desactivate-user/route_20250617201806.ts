// pages/api/deactivate-user.ts
import admin from 'firebase-admin'
import type { NextApiRequest, NextApiResponse } from 'next'
import nodemailer from 'nodemailer'

// Initialiser Firebase Admin
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }),
  })
}

// Configurer le transporteur Mailtrap
const transporter = nodemailer.createTransport({
  host: process.env.MAILTRAP_HOST || 'sandbox.smtp.mailtrap.io',
  port: parseInt(process.env.MAILTRAP_PORT || '2525'),
  auth: {
    user: process.env.MAILTRAP_USER,
    pass: process.env.MAILTRAP_PASS,
  },
})

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' })
  }

  try {
    const { email, clientName, reason, customMessage } = req.body

    // Validation
    if (!email || !clientName || !reason) {
      return res.status(400).json({
        success: false,
        error: 'Email, client name and reason are required',
      })
    }

    // 1. Désactiver le compte Firebase
    try {
      const user = await admin.auth().getUserByEmail(email)
      await admin.auth().updateUser(user.uid, { disabled: true })
    } catch (error) {
      console.error('Firebase Auth error:', error)
      // Continuer même si l'utilisateur n'existe pas
    }

    // 2. Envoyer l'email
    const mailOptions = {
      from: '"ExpediGo Support" <support@expedigo.com>',
      to: email,
      subject: 'Account Deactivation Notice',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #4a4a4a;">Hello ${clientName},</h2>
          <p>Your ExpediGo account has been deactivated by our security team.</p>
          
          <div style="background: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3 style="color: #333; margin-top: 0;">Deactivation reason:</h3>
            <p>${reason}</p>
            
            ${customMessage ? `
              <h3 style="color: #333; margin-top: 15px;">Additional message:</h3>
              <p>${customMessage}</p>
            ` : ''}
          </div>
          
          <p>If you believe this is an error, please contact our customer service.</p>
          
          <p>Best regards,<br/><strong>ExpediGo Security Team</strong></p>
        </div>
      `,
    }

    const info = await transporter.sendMail(mailOptions)

    return res.status(200).json({
      success: true,
      message: 'Account deactivated and notification sent',
      messageId: info.messageId,
    })
  } catch (error) {
    console.error('Error:', error)
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error',
    })
  }
}