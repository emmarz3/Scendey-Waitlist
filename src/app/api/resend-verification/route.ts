import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { clientKey, digest, rateLimit, token } from "@/lib/security";
import { sendMail, templates } from "@/lib/email";

const schema = z.object({
  email: z.preprocess(
    value => typeof value === "string" ? value.trim().toLowerCase() : value,
    z.email().max(254),
  ),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });

  const key = await clientKey("resend-verification");
  if (!await rateLimit(key, 5) || !await rateLimit(`resend-email:${digest(parsed.data.email).slice(0, 24)}`, 3)) {
    return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
  }

  const entry = await db.waitlistEntry.findUnique({ where: { email: parsed.data.email } });
  let previewVerificationUrl: string | undefined;

  if (entry && entry.status === "PENDING") {
    const raw = token();
    await db.emailVerificationToken.updateMany({
      where: { entryId: entry.id, purpose: "VERIFY", usedAt: null },
      data: { usedAt: new Date() },
    });
    await db.emailVerificationToken.create({
      data: {
        digest: digest(raw),
        purpose: "VERIFY",
        entryId: entry.id,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    const baseUrl = (process.env.APP_URL ?? new URL(request.url).origin).replace(/\/+$/, "");
    const verificationLink = `${baseUrl}/confirm/${raw}`;
    const delivery = await sendMail({
      to: entry.email,
      ...templates.verification(verificationLink, {
        queueNumber: entry.queueNumber,
        role: entry.role,
        name: entry.role === "BRAND" ? entry.brandName : entry.name,
        registeredAt: entry.createdAt,
        statusUrl: `${baseUrl}/my-status`,
      }),
    });
    if (!delivery.sent && process.env.NODE_ENV !== "production") previewVerificationUrl = verificationLink;
  }

  return NextResponse.json({
    ok: true,
    message: "If that address has a pending signup, we’ll send a fresh verification link when email delivery is available.",
    ...(previewVerificationUrl ? { previewVerificationUrl } : {}),
  });
}
