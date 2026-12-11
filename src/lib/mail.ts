import "server-only";
import nodemailer from "nodemailer";

/**
 * Envoi d'e-mails via SMTP. Variables : SMTP_URL (ex. smtps://hotelfemi%40gmail.com:MOT_DE_PASSE_APPLICATION@smtp.gmail.com:465)
 * et MAIL_FROM (facultatif). Sans SMTP_URL, rien n'est envoyé (la demande reste visible dans l'administration).
 */
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  const url = process.env.SMTP_URL;
  if (!url || !to) return false;
  try {
    const transport = nodemailer.createTransport(url, { connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000 });
    await transport.sendMail({ from: process.env.MAIL_FROM || to, to, subject, text });
    return true;
  } catch (error) {
    console.error("[mail]", error instanceof Error ? error.message : error);
    return false;
  }
}
