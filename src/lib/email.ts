import nodemailer from "nodemailer";

export type Mail = { to: string; subject: string; html: string; text?: string; from?: string };

type RegistrationCardDetails = {
  queueNumber: number;
  role: string;
  name?: string | null;
  registeredAt: Date | string;
  statusUrl: string;
};

const escapeHtml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const paragraphs = (value: string) => value.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => `<p>${escapeHtml(line)}</p>`).join("");

function registrationNumber(value: number) {
  return `#${String(value).padStart(4, "0")}`;
}

function registrationDate(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(date);
}

/**
 * SCENDEY's email-safe registration pass.
 * The design deliberately uses nested tables and inline styles so the card
 * remains composed in Gmail, Outlook and mobile email clients.
 */
function registrationCard(details: RegistrationCardDetails, verified = false) {
  const number = registrationNumber(details.queueNumber);
  const name = escapeHtml(details.name?.trim() || "SCENDEY member");
  const role = details.role === "BRAND" ? "BRAND" : "SHOPPER";
  const date = escapeHtml(registrationDate(details.registeredAt));
  const status = verified ? "EMAIL VERIFIED" : "VERIFICATION PENDING";
  const statusColor = verified ? "#8ED5B1" : "#F2B66D";
  const statusDescription = verified
    ? "Your email address is verified and your waitlist registration is active."
    : "Confirm your email address to activate your waitlist registration.";

  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:560px;margin:28px auto;border-collapse:separate;border-spacing:0;background:#171A1D;border:1px solid #34393D;border-radius:5px;overflow:hidden">
      <tr><td height="6" style="height:6px;background:#D62832;font-size:0;line-height:0">&nbsp;</td></tr>
      <tr>
        <td style="padding:24px 26px 19px;background:#202428;border-bottom:1px solid #3B4145">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td valign="middle">
                <p style="margin:0;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:21px;line-height:1;font-weight:800;letter-spacing:-1px">SCENDEY<span style="color:#D62832">.</span></p>
                <p style="margin:7px 0 0;color:#AEB5B9;font-family:Arial,Helvetica,sans-serif;font-size:9px;line-height:1.4;font-weight:700;letter-spacing:2px">ONE COMMUNITY. ONE MARKETPLACE.</p>
              </td>
              <td align="right" valign="middle">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #555D62">
                  <tr><td style="padding:7px 9px;color:#E3E6E7;font-family:Arial,Helvetica,sans-serif;font-size:9px;line-height:1;font-weight:700;letter-spacing:1.3px">WAITLIST / PASS</td></tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:27px 26px 24px">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td valign="middle">
                <p style="margin:0 0 10px;color:#AEB5B9;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:1.3;font-weight:700;letter-spacing:2px">OFFICIAL REGISTRATION NUMBER</p>
                <p style="margin:0;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:48px;line-height:1.05;font-weight:800;letter-spacing:-2px">${number}</p>
              </td>
              <td width="86" align="right" valign="middle">
                <table role="presentation" width="70" height="70" cellspacing="0" cellpadding="0" border="0" style="width:70px;height:70px;border:1px solid #D62832;border-radius:50%">
                  <tr><td align="center" valign="middle" style="color:#D62832;font-family:Arial,Helvetica,sans-serif;font-size:25px;line-height:1;font-weight:800">S<span style="font-size:9px;vertical-align:top">/</span></td></tr>
                </table>
              </td>
            </tr>
          </table>
          <p style="margin:17px 0 5px;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:20px;line-height:1.25;font-weight:700">You're on the list, ${name}.</p>
          <p style="margin:0;color:#B9C0C4;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.65">This is your personal SCENDEY waitlist reference. Keep this email somewhere safe.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:0 26px 24px">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:collapse">
            <tr>
              <td width="50%" valign="top" style="padding:15px 12px 14px 0;border-top:1px solid #3B4145;border-bottom:1px solid #3B4145">
                <p style="margin:0 0 7px;color:#8F989D;font-family:Arial,Helvetica,sans-serif;font-size:9px;line-height:1.2;font-weight:700;letter-spacing:1.5px">MEMBER NAME</p>
                <p style="margin:0;color:#F3F4F4;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.4;font-weight:700">${name}</p>
              </td>
              <td width="50%" valign="top" style="padding:15px 0 14px 12px;border-top:1px solid #3B4145;border-bottom:1px solid #3B4145">
                <p style="margin:0 0 7px;color:#8F989D;font-family:Arial,Helvetica,sans-serif;font-size:9px;line-height:1.2;font-weight:700;letter-spacing:1.5px">SIGNUP TYPE</p>
                <p style="margin:0;color:#F3F4F4;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.4;font-weight:700">${role}</p>
              </td>
            </tr>
            <tr>
              <td width="50%" valign="top" style="padding:15px 12px 0 0">
                <p style="margin:0 0 7px;color:#8F989D;font-family:Arial,Helvetica,sans-serif;font-size:9px;line-height:1.2;font-weight:700;letter-spacing:1.5px">DATE REGISTERED</p>
                <p style="margin:0;color:#F3F4F4;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.4;font-weight:700">${date}</p>
              </td>
              <td width="50%" valign="top" style="padding:15px 0 0 12px">
                <p style="margin:0 0 7px;color:#8F989D;font-family:Arial,Helvetica,sans-serif;font-size:9px;line-height:1.2;font-weight:700;letter-spacing:1.5px">EMAIL STATUS</p>
                <p style="margin:0;color:${statusColor};font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.4;font-weight:800;letter-spacing:.3px">${status}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:15px 26px;background:#202428;border-top:1px solid #3B4145">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td valign="middle" style="color:#B9C0C4;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:1.6">${statusDescription}</td>
              <td width="60" align="right" valign="middle" style="color:#D62832;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:1;font-weight:800;letter-spacing:1px">SC / 01</td>
            </tr>
          </table>
        </td>
      </tr>
      <tr><td height="4" style="height:4px;background:#D62832;font-size:0;line-height:0">&nbsp;</td></tr>
    </table>`;
}

function emailFrame(content: string) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <title>SCENDEY</title>
</head>
<body style="margin:0;padding:0;background:#F0F1F1">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">Your SCENDEY waitlist registration card and verification link are inside.</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;background:#F0F1F1">
    <tr><td align="center" style="padding:32px 12px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:620px;background:#FFFFFF;border:1px solid #E0E2E3">
        <tr><td style="padding:30px 28px 12px;font-family:Arial,Helvetica,sans-serif;color:#171A1D">${content}</td></tr>
        <tr><td style="padding:0 28px 27px;color:#747B7F;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:1.7">You received this message because this email address was used to register for the SCENDEY waitlist. If you did not submit this registration, you can ignore this email.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export const templates = {
  verification: (link: string, registration?: RegistrationCardDetails) => {
    const safeLink = escapeHtml(link);
    const card = registration ? registrationCard(registration) : "";
    const statusLink = registration
      ? `<p style="margin:14px 0 0;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6"><a href="${escapeHtml(registration.statusUrl)}" style="color:#262A2E;text-decoration:underline;font-weight:700">VIEW MY WAITLIST STATUS</a></p>`
      : "";
    const greeting = registration?.name?.trim() ? `Hi ${escapeHtml(registration.name.trim())},` : "Hello,";
    const text = [
      greeting,
      "Your SCENDEY waitlist signup has been saved.",
      ...(registration ? [
        `Registration number: ${registrationNumber(registration.queueNumber)}`,
        `Signup type: ${registration.role === "BRAND" ? "Brand" : "Shopper"}`,
        `Registration date: ${registrationDate(registration.registeredAt)}`,
        "Email status: Verification pending.",
        "Your registration number is your personal reference, not a promise of priority or launch access.",
      ] : []),
      `Verify your email to activate your registration: ${link}`,
      ...(registration ? [`Check your waitlist status: ${registration.statusUrl}`] : []),
      "This verification link expires in 24 hours.",
      "SCENDEY · ONE COMMUNITY. ONE MARKETPLACE.",
    ].join("\n\n");

    return {
      subject: registration
        ? `Your SCENDEY registration card ${registrationNumber(registration.queueNumber)} — verify your email`
        : "Confirm your SCENDEY waitlist signup",
      text,
      html: emailFrame(`
        <p style="margin:0 0 10px;color:#D62832;font-size:10px;font-weight:800;letter-spacing:2px">SCENDEY / WAITLIST REGISTRATION</p>
        <h1 style="margin:0 0 12px;color:#171A1D;font-family:Arial,Helvetica,sans-serif;font-size:27px;line-height:1.2;font-weight:800;letter-spacing:-.7px">Your place is saved.</h1>
        <p style="margin:0;color:#555D61;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.7">${greeting} Thank you for joining SCENDEY. We’ve assigned your personal registration number. Please verify your email to activate your waitlist registration.</p>
        ${card}
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:22px auto 0">
          <tr><td align="center" bgcolor="#D62832" style="background:#D62832;border-radius:3px">
            <a href="${safeLink}" style="display:inline-block;padding:16px 25px;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1;font-weight:800;letter-spacing:1px;text-decoration:none">VERIFY EMAIL TO ACTIVATE</a>
          </td></tr>
        </table>
        ${statusLink}
        <p style="margin:22px 0 0;color:#747B7F;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.7;text-align:center">This secure verification link expires in 24 hours. Your registration number is assigned, but your email is not verified until you complete this step.</p>
      `),
    };
  },
  welcome: (role: string, link: string, registration?: RegistrationCardDetails) => {
    const safeLink = escapeHtml(link);
    const card = registration ? registrationCard(registration, true) : "";
    const greeting = registration?.name?.trim() ? `Hi ${escapeHtml(registration.name.trim())},` : "Hello,";
    return {
      subject: registration
        ? `SCENDEY registration verified — ${registrationNumber(registration.queueNumber)}`
        : "You’re on the SCENDEY waitlist",
      text: [
        greeting,
        "Your email is confirmed and your SCENDEY waitlist registration is active.",
        ...(registration ? [
          `Registration number: ${registrationNumber(registration.queueNumber)}`,
          `Signup type: ${registration.role === "BRAND" ? "Brand" : "Shopper"}`,
          `Registration date: ${registrationDate(registration.registeredAt)}`,
          `Check your waitlist status: ${registration.statusUrl}`,
        ] : []),
        `Manage your email preferences: ${link}`,
        "SCENDEY · ONE COMMUNITY. ONE MARKETPLACE.",
      ].join("\n\n"),
      html: emailFrame(`
        <p style="margin:0 0 10px;color:#D62832;font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:800;letter-spacing:2px">SCENDEY / EMAIL VERIFIED</p>
        <h1 style="margin:0 0 12px;color:#171A1D;font-family:Arial,Helvetica,sans-serif;font-size:27px;line-height:1.2;font-weight:800;letter-spacing:-.7px">You're officially on the list.</h1>
        <p style="margin:0;color:#555D61;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.7">${greeting} Your email is now verified and your waitlist registration is active. We’ll share meaningful SCENDEY updates with you${role === "BRAND" ? " as we prepare tools for brands" : " as we prepare a new way to discover brands"}.</p>
        ${card}
        ${registration ? `<p style="margin:14px 0 18px;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:12px"><a href="${escapeHtml(registration.statusUrl)}" style="color:#262A2E;text-decoration:underline;font-weight:700">VIEW MY WAITLIST STATUS</a></p>` : ""}
        <p style="margin:0;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:11px"><a href="${safeLink}" style="color:#262A2E;text-decoration:underline">Manage email preferences</a></p>
      `),
    };
  },
  invitation: (link: string) => ({ subject: "Your SCENDEY invitation", html: `<p>Your SCENDEY invitation is ready.</p><p><a href="${link}">View your invitation</a></p>` }),
  progress: (content: string, link: string) => ({ subject: "A SCENDEY progress update", html: `${paragraphs(content)}<p><a href="${escapeHtml(link)}">Manage preferences</a></p>` }),
  unsubscribe: () => ({ subject: "You’re unsubscribed from SCENDEY updates", html: "<p>Your email preferences have been updated. You will not receive campaign updates.</p>" }),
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
