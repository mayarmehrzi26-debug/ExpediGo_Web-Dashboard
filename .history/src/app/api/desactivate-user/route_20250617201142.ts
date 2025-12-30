import type { NextApiRequest, NextApiResponse } from 'next'
import nodemailer from 'nodemailer'

// Configuration du transporteur Mailtrap
const transporter = nodemailer.createTransport({
  host: 'sandbox.smtp.mailtrap.io',
  port: 2525,
  auth: {
    user: process.env.MAILTRAP_USER,
    pass: process.env.MAILTRAP_PASS
  },
  connectionTimeout: 5000,
  greetingTimeout: 5000,
  socketTimeout: 5000
})

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Méthode non autorisée' })
  }

  const { email, clientName, reason, customMessage } = req.body

  // Validation des données
  if (!email || !clientName || !reason) {
    return res.status(400).json({ 
      success: false, 
      error: 'Email, nom du client et raison sont requis' 
    })
  }

  try {
    // Envoi de l'email de désactivation
    const mailOptions = {
      from: '"ExpediGo Support" <support@expedigo.com>',
      to: email,
      subject: 'Désactivation de votre compte ExpediGo',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #4a4a4a;">Bonjour ${clientName},</h2>
          <p>Nous vous informons que votre compte ExpediGo a été désactivé par notre équipe de sécurité.</p>
          
          <div style="background: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3 style="color: #333; margin-top: 0;">Raison de la désactivation :</h3>
            <p>${reason}</p>
            
            ${customMessage ? `
              <h3 style="color: #333; margin-top: 15px;">Message complémentaire :</h3>
              <p>${customMessage}</p>
            ` : ''}
          </div>
          
          <p>Si vous pensez qu'il s'agit d'une erreur, veuillez contacter notre service client.</p>
          
          <p>Cordialement,<br/><strong>L'équipe de sécurité ExpediGo</strong></p>
        </div>
      `,
      text: `Bonjour ${clientName},\n\nNous vous informons que votre compte ExpediGo a été désactivé.\n\nRaison: ${reason}\n\n${
        customMessage ? `Message complémentaire: ${customMessage}\n\n` : ''
      }Si vous pensez qu'il s'agit d'une erreur, veuillez contacter notre service client.\n\nCordialement,\nL'équipe de sécurité ExpediGo`
    }

    const info = await transporter.sendMail(mailOptions)
    
    return res.status(200).json({ 
      success: true, 
      message: 'Email de désactivation envoyé avec succès',
      messageId: info.messageId 
    })
  } catch (error) {
    console.error('Erreur lors de l\'envoi de l\'email:', error)
    return res.status(500).json({ 
      success: false, 
      error: 'Échec de l\'envoi de l\'email',
      details: error instanceof Error ? error.message : 'Erreur inconnue'
    })
  }
}