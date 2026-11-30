const nodemailer = require("nodemailer");
const dotenv = require("dotenv");

dotenv.config({ path: ".env.local" });
dotenv.config();

async function main() {
  const password = process.env.RESEND_SMTP_PASSWORD;
  if (!password) {
    throw new Error("RESEND_SMTP_PASSWORD is not set in .env.local, .env, or the environment.");
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.resend.com",
    secure: true,
    port: 465,
    auth: {
      user: "resend",
      pass: password,
    },
  });

  const info = await transporter.sendMail({
    from: "onboarding@resend.dev",
    to: "delivered@resend.dev",
    subject: "Scendey Email Test",
    html: "<strong>Scendey email integration works!</strong>",
  });

  console.log("Message sent:", info.messageId);
}

main().catch(error => {
  console.error("Email test failed:", error);
  process.exitCode = 1;
});
