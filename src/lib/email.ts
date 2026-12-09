import nodemailer from "nodemailer";

export type Mail = { to: string; subject: string; html: string; text?: string; from?: string };

const escapeHtml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const paragraphs = (value: string) => value.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => `<p>${escapeHtml(line)}</p>`).join("");

export const templates = {
  verification: (link: string) => ({ subject: "Confirm your SCENDEY waitlist signup", html: `<p>Thanks for joining SCENDEY.</p><p><a href="${link}">Confirm your email</a> to complete your signup. This link expires in 24 hours.</p>` }),
  welcome: (role: string, link: string) => ({ subject: "You’re on the SCENDEY waitlist", html: `<p>Your email is confirmed. We’ll share meaningful SCENDEY updates with you${role === "BRAND" ? " as we prepare tools for brands" : " as we prepare a new way to discover brands"}.</p><p><a href="${link}">Manage your email preferences</a></p>` }),
  invitation: (link: string) => ({ subject: "Your SCENDEY invitation", html: `<p>Your SCENDEY invitation is ready.</p><p><a href="${link}">View your invitation</a></p>` }),
  progress: (content: string, link: string) => ({ subject: "A SCENDEY progress update", html: `${paragraphs(content)}<p><a href="${escapeHtml(link)}">Manage preferences</a></p>` }),
  unsubscribe: () => ({ subject: "You’re unsubscribed from SCENDEY updates", html: "<p>Your email preferences have been updated. You will not receive campaign updates.</p>" })
};

const smtpConfig = () => ({
  host: process.env.RESEND_SMTP_HOST?.trim(),
  port: Number(process.env.RESEND_SMTP_PORT || 587),
  username: process.env.RESEND_SMTP_USERNAME?.trim(),
  password: process.env.RESEND_SMTP_PASSWORD,
});

export function isEmailConfigured() {
  const { host, port, username, password } = smtpConfig();
  return Boolean(host && Number.isInteger(port) && port > 0 && username && password && process.env.EMAIL_FROM?.trim());
}

function createTransporter() {
  const { host, port, username, password } = smtpConfig();
  if (!host || !username || !password || !Number.isInteger(port) || port <= 0) {
    throw new Error("SMTP email delivery is not configured.");
  }
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user: username, pass: password },
  });
}

export async function verifyEmailConnection() {
  if (!isEmailConfigured()) return false;
  try {
    await createTransporter().verify();
    console.info("Resend SMTP connection successful.");
    return true;
  } catch (error) {
    console.error("Resend SMTP connection failed:", error instanceof Error ? error.message : "Unknown SMTP error");
    return false;
  }
}

export async function sendMail(mail: Mail) {
  if (!isEmailConfigured()) {
    if (process.env.NODE_ENV !== "production") console.info(`[SCENDEY mail preview] ${mail.subject} to ${mail.to}\n${mail.html}`);
    return { sent: false, reason: "Email delivery is not configured." };
  }
  try {
    const info = await createTransporter().sendMail({
      from: mail.from ?? process.env.EMAIL_FROM,
      to: mail.to,
      subject: mail.subject,
      html: mail.html,
      ...(mail.text ? { text: mail.text } : {}),
    });
    console.info("Email sent:", info.messageId);
    return { sent: true as const, messageId: info.messageId };
  } catch (error) {
    console.error("Email sending failed:", error instanceof Error ? error.message : "Unknown SMTP error");
    return { sent: false, reason: "Email provider could not send the message." };
  }
}

export function sendWaitlistConfirmation({ email, brandName, verificationLink }: { email: string; brandName: string; verificationLink: string }) {
  const safeBrandName = escapeHtml(brandName);
  const safeVerificationLink = escapeHtml(verificationLink);
  return sendMail({
    to: email,
    subject: "You're on the Scendey waitlist!",
    text: `Hi ${brandName}, we received your Scendey waitlist registration. Confirm your email to complete signup: ${verificationLink}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:30px;color:#222"><h1>Welcome to Scendey!</h1><p>Hi ${safeBrandName},</p><p>Thank you for joining the Scendey waitlist. We're excited to have your brand with us.</p><p>Confirm your email to complete your signup. We'll keep you updated as we prepare for launch.</p><p><a href="${safeVerificationLink}">Confirm your email</a></p><p>Stay tuned!</p><strong>The Scendey Team</strong></div>`,
  });
}
