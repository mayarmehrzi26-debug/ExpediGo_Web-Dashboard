import { type NextRequest, NextResponse } from "next/server"
import nodemailer from "nodemailer"
import admin from "firebase-admin"

// Initialiser Firebase Admin (à faire une seule fois)
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
  })
}

// Configuration Mailtrap
const transporter = nodemailer.createTransporter({
  host: "sandbox.smtp.mailtrap.io",
  port: 2525,
  auth: {
    user: process.env.MAILTRAP_USER,
    pass: process.env.MAILTRAP_PASS,
  },
})

export async function POST(request: NextRequest) {
  try {
    const { email, reason, customMessage, clientName } = await request.json()

    if (!email || !reason) {
      return NextResponse.json({ error: "Email et raison sont requis" }, { status: 400 })
    }

    // 1. Trouver et désactiver l'utilisateur dans Firebase Auth
    try {
      const userRecord = await admin.auth().getUserByEmail(email)

      await admin.auth().updateUser(userRecord.uid, {
        disabled: true,
      })
    } catch (authError) {
      console.error("Erreur Firebase Auth:", authError)
      // Continuer même si l'utilisateur n'existe pas dans Auth
    }

    // 2. Préparer le contenu de l'email
    const emailContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Compte temporairement désactivé</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0; font-size: 28px;">⚠️ Compte Désactivé</h1>
        </div>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e9ecef;">
          <p style="font-size: 16px; margin-bottom: 20px;">Bonjour ${clientName || ""},</p>
          
          <p style="font-size: 16px; margin-bottom: 25px;">
            Nous vous informons que votre compte a été temporairement désactivé suite à une analyse de votre activité.
          </p>
          
          <div style="background: #fff3cd; border: 1px solid #ffeaa7; border-left: 4px solid #fdcb6e; padding: 20px; margin: 25px 0; border-radius: 5px;">
            <h3 style="color: #856404; margin: 0 0 10px 0; font-size: 18px;">📋 Raison de la désactivation :</h3>
            <p style="color: #856404; margin: 0; font-size: 16px; font-weight: 500;">${reason}</p>
          </div>
          
          ${
            customMessage
              ? `
          <div style="background: #e3f2fd; border: 1px solid #bbdefb; border-left: 4px solid #2196f3; padding: 20px; margin: 25px 0; border-radius: 5px;">
            <h3 style="color: #1565c0; margin: 0 0 10px 0; font-size: 18px;">💬 Message complémentaire :</h3>
            <p style="color: #1565c0; margin: 0; font-size: 16px;">${customMessage}</p>
          </div>
          `
              : ""
          }
          
          <div style="background: #f8d7da; border: 1px solid #f5c6cb; border-left: 4px solid #dc3545; padding: 20px; margin: 25px 0; border-radius: 5px;">
            <h3 style="color: #721c24; margin: 0 0 10px 0; font-size: 18px;">🚫 Conséquences :</h3>
            <ul style="color: #721c24; margin: 10px 0; padding-left: 20px;">
              <li>Vous ne pouvez plus vous connecter à votre compte</li>
              <li>Vos commandes en cours peuvent être annulées</li>
              <li>L'accès à nos services est suspendu</li>
            </ul>
          </div>
          
          <div style="background: #d1ecf1; border: 1px solid #bee5eb; border-left: 4px solid #17a2b8; padding: 20px; margin: 25px 0; border-radius: 5px;">
            <h3 style="color: #0c5460; margin: 0 0 10px 0; font-size: 18px;">📞 Que faire maintenant ?</h3>
            <p style="color: #0c5460; margin: 0; font-size: 16px;">
              Si vous pensez qu'il s'agit d'une erreur ou si vous souhaitez contester cette décision, 
              veuillez contacter notre service client à <strong>support@votre-site.com</strong> 
              en précisant votre adresse email et les détails de votre situation.
            </p>
          </div>
          
          <div style="text-align: center; margin-top: 40px; padding-top: 20px; border-top: 2px solid #e9ecef;">
            <p style="color: #6c757d; font-size: 14px; margin: 0;">
              Cet email a été envoyé automatiquement, merci de ne pas y répondre.<br>
              © ${new Date().getFullYear()} Votre Entreprise - Tous droits réservés
            </p>
          </div>
        </div>
      </body>
      </html>
    `

    // 3. Envoyer l'email via Mailtrap
    await transporter.sendMail({
      from: '"Support Client" <support@votre-site.com>',
      to: email,
      subject: "⚠️ Votre compte a été temporairement désactivé",
      html: emailContent,
    })

    return NextResponse.json({
      success: true,
      message: "Compte désactivé et email envoyé avec succès",
    })
  } catch (error) {
    console.error("Erreur lors de la désactivation:", error)
    return NextResponse.json({ error: "Erreur lors de la désactivation du compte" }, { status: 500 })
  }
}
