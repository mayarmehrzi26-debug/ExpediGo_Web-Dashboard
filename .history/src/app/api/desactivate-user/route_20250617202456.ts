import admin from "firebase-admin"
import type { NextApiRequest, NextApiResponse } from "next"
import nodemailer from "nodemailer"

// Initialize Firebase Admin
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
  })
}

// Configure Mailtrap transporter
const transporter = nodemailer.createTransporter({
  host: process.env.MAILTRAP_HOST || "sandbox.smtp.mailtrap.io",
  port: Number.parseInt(process.env.MAILTRAP_PORT || "2525"),
  auth: {
    user: process.env.MAILTRAP_USER,
    pass: process.env.MAILTRAP_PASS,
  },
})

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Only allow POST requests
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method not allowed" })
  }

  try {
    const { email, clientName, reason, customMessage } = req.body

    // Validation
    if (!email || !clientName || !reason) {
      return res.status(400).json({
        success: false,
        error: "Email, client name and reason are required",
      })
    }

    // 1. Disable Firebase account
    try {
      const user = await admin.auth().getUserByEmail(email)
      await admin.auth().updateUser(user.uid, { disabled: true })
      console.log(`Successfully disabled user: ${email}`)
    } catch (error) {
      console.error("Firebase Auth error:", error)
      // Continue even if user doesn't exist in Firebase
    }

    // 2. Send notification email
    const mailOptions = {
      from: '"ExpediGo Support" <support@expedigo.com>',
      to: email,
      subject: "Account Deactivation Notice",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px;">
            <h1 style="color: white; margin: 0; font-size: 28px;">ExpediGo</h1>
            <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0;">Account Security Notice</p>
          </div>
          
          <div style="background: #f8f9fa; padding: 30px; border-radius: 10px; border-left: 4px solid #dc3545;">
            <h2 style="color: #495057; margin-top: 0;">Hello ${clientName},</h2>
            <p style="color: #6c757d; line-height: 1.6;">Your ExpediGo account has been temporarily deactivated by our security team.</p>
            
            <div style="background: white; padding: 20px; border-radius: 8px; margin: 25px 0; border: 1px solid #dee2e6;">
              <h3 style="color: #dc3545; margin-top: 0; display: flex; align-items: center;">
                <span style="margin-right: 10px;">⚠️</span>
                Deactivation Reason:
              </h3>
              <p style="color: #495057; margin: 0; font-weight: 500;">${reason}</p>
              
              ${
                customMessage
                  ? `
                <h3 style="color: #495057; margin: 20px 0 10px 0;">Additional Information:</h3>
                <p style="color: #6c757d; margin: 0; line-height: 1.6;">${customMessage}</p>
              `
                  : ""
              }
            </div>
            
            <div style="background: #e3f2fd; padding: 20px; border-radius: 8px; border-left: 4px solid #2196f3; margin: 25px 0;">
              <h3 style="color: #1976d2; margin-top: 0;">What happens next?</h3>
              <ul style="color: #455a64; line-height: 1.6; margin: 0; padding-left: 20px;">
                <li>Your account access has been temporarily suspended</li>
                <li>Any pending orders will be processed normally</li>
                <li>You can contact our support team to discuss this decision</li>
              </ul>
            </div>
            
            <p style="color: #6c757d; line-height: 1.6;">If you believe this is an error or would like to appeal this decision, please contact our customer service team immediately.</p>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="mailto:support@expedigo.com" style="background: #007bff; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: 500;">Contact Support</a>
            </div>
            
            <hr style="border: none; border-top: 1px solid #dee2e6; margin: 30px 0;">
            
            <p style="color: #6c757d; margin: 0;">
              Best regards,<br/>
              <strong style="color: #495057;">ExpediGo Security Team</strong>
            </p>
          </div>
          
          <div style="text-align: center; margin-top: 30px; padding: 20px; color: #6c757d; font-size: 12px;">
            <p>This is an automated message. Please do not reply to this email.</p>
            <p>© 2024 ExpediGo. All rights reserved.</p>
          </div>
        </div>
      `,
    }

    const info = await transporter.sendMail(mailOptions)
    console.log("Email sent successfully:", info.messageId)

    return res.status(200).json({
      success: true,
      message: "Account deactivated and notification sent successfully",
      messageId: info.messageId,
    })
  } catch (error) {
    console.error("Deactivation error:", error)
    return res.status(500).json({
      success: false,
      error: "Internal server error",
      details: error instanceof Error ? error.message : "Unknown error occurred",
    })
  }
}
