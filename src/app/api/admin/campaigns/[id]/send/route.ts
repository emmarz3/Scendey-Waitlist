import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentAdmin, token, digest } from "@/lib/security";
import { isEmailConfigured, sendMail, templates } from "@/lib/email";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  if (body.confirmed !== true) return NextResponse.json({ error: "Confirm this campaign before sending." }, { status: 400 });
  if (!isEmailConfigured()) return NextResponse.json({ error: "Email delivery is not configured. No messages were sent." }, { status: 503 });

  const { id } = await params;
  const campaign = await db.campaign.findUnique({ where: { id } });
  const content = await db.campaignSetting.findUnique({ where: { key: `campaign-body:${id}` } });
  if (!campaign || !content) return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  if (["SENDING", "SENT", "FAILED"].includes(campaign.status)) return NextResponse.json({ error: "This campaign has already been processed and cannot be sent again." }, { status: 409 });

  const recipients = await db.waitlistEntry.findMany({
    where: { status: "CONFIRMED", consent: true, unsubscribedAt: null, ...(campaign.segment === "ALL" ? {} : { role: campaign.segment }) },
    take: 100,
    select: { id: true, email: true, role: true },
  });
  if (recipients.length > 50) return NextResponse.json({ error: "This campaign exceeds the current 50-recipient send limit. Segment the audience into smaller batches." }, { status: 400 });
  if (!recipients.length) return NextResponse.json({ error: "No opted-in, verified recipients are in this segment." }, { status: 400 });
  const claimed = await db.campaign.updateMany({ where: { id, status: "DRAFT" }, data: { status: "SENDING" } });
  if (claimed.count !== 1) return NextResponse.json({ error: "This campaign has already been claimed for sending." }, { status: 409 });

  let delivered = 0;
  for (const entry of recipients) {
    const raw = token();
    await db.emailVerificationToken.create({ data: { digest: digest(raw), purpose: "UNSUBSCRIBE", entryId: entry.id, expiresAt: new Date("9999-12-31") } });
    const url = `${process.env.APP_URL ?? new URL(request.url).origin}/unsubscribe/${raw}`;
    const template = templates.progress(content.value, url);
    const sent = await sendMail({ to: entry.email, subject: campaign.subject, html: template.html });
    await db.campaignRecipient.upsert({
      where: { campaignId_entryId: { campaignId: id, entryId: entry.id } },
      create: { campaignId: id, entryId: entry.id, event: sent.sent ? "SENT" : "FAILED", detail: sent.sent ? null : sent.reason },
      update: { event: sent.sent ? "SENT" : "FAILED", detail: sent.sent ? null : sent.reason },
    });
    if (sent.sent) {
      delivered++;
      await db.analyticsEvent.create({ data: { name: "campaign_email_sent", role: entry.role, entryId: entry.id } });
    }
  }
  await db.campaign.update({ where: { id }, data: { status: delivered === recipients.length ? "SENT" : "FAILED", sentAt: delivered ? new Date() : null } });
  await db.auditLog.create({ data: { adminId: admin.id, action: "campaign.send", target: id, metadata: JSON.stringify({ recipients: recipients.length, delivered }) } });
  return NextResponse.json({ ok: delivered === recipients.length, recipients: recipients.length, delivered });
}
