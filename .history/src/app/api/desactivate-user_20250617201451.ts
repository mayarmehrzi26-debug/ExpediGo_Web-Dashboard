import type { NextApiRequest, NextApiResponse } from 'next'
import nodemailer from 'nodemailer'

// Configure Mailtrap transporter
const transporter = nodemailer.createTransport({
  host: 'sandbox.smtp.mailtrap.io',
  port: 2525,
  auth: {
    user: process.env.MAILTRAP_USER,
    pass: process.env.MAILTRAP_PASS
  }
})

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' })
  }

  const { email, clientName, reason, customMessage } = req.body

  // Validate input
  if (!email || !clientName || !reason) {
    return res.status(400).json({ 
      success: false, 
      error: 'Email, client name and reason are required' 
    })
  }

  try {
    // Send deactivation email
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
      text: `Hello ${clientName},\n\nYour ExpediGo account has been deactivated.\n\nReason: ${reason}\n\n${
        customMessage ? `Additional message: ${customMessage}\n\n` : ''
      }If you believe this is an error, please contact our customer service.\n\nBest regards,\nExpediGo Security Team`
    }

    const info = await transporter.sendMail(mailOptions)
    
    return res.status(200).json({ 
      success: true, 
      message: 'Deactivation email sent successfully',
      messageId: info.messageId 
    })
  } catch (error) {
    console.error('Error sending email:', error)
    return res.status(500).json({ 
      success: false, 
      error: 'Failed to send email',
      details: error instanceof Error ? error.message : 'Unknown error'
    })
  }
}