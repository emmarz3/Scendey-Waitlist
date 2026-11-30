import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentAdmin } from "@/lib/security";
import { isEmailConfigured, sendMail } from "@/lib/email";

export async function POST() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ success: false, message: "Sign in required." }, { status: 401 });
  if (!isEmailConfigured()) {
    return NextResponse.json({ success: false, message: "Email delivery is not configured." }, { status: 503 });
  }

  const result = await sendMail({
    to: "delivered@resend.dev",
    subject: "Scendey Email Test",
    text: "Your Scendey email integration is working!",
    html: "<h1>Welcome to Scendey!</h1><p>Your email integration is working successfully.</p>",
  });

  await db.auditLog.create({
    data: {
      adminId: admin.id,
      action: "email.test_send",
      target: "delivered@resend.dev",
      metadata: JSON.stringify({ sent: result.sent }),
    },
  });

  if (!result.sent) {
    return NextResponse.json({ success: false, message: result.reason }, { status: 502 });
  }

  return NextResponse.json({
    success: true,
    message: "Test email sent successfully",
    messageId: result.messageId,
  });
}
