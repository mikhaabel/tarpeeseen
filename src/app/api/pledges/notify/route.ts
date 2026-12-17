import { NextResponse } from "next/server";
import { Resend } from "resend";

interface NotifyPayload {
  donorName: string;
  donorEmail: string;
  orgName: string;
  orgContactEmail: string;
  orgAddress: string;
  orgOpeningHours: string;
  needTitle: string;
  quantity: number;
  deliveryMethod: "posti" | "dropoff";
  postiCode?: string;
  deliveryNote?: string;
  cancelToken?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as NotifyPayload;
    const { origin } = new URL(request.url);
    const cancelUrl = body.cancelToken
      ? `${origin}/peruuta/${body.cancelToken}`
      : null;

    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail =
      process.env.EMAIL_FROM ?? "Tarpeeseen <onboarding@resend.dev>";

    const deliverySummary =
      body.deliveryMethod === "posti"
        ? `Postin Helposti-koodi: ${body.postiCode ?? "-"} (järjestö maksaa postikulut)`
        : `Toimitus paikan päälle: ${body.orgAddress} (${body.orgOpeningHours})`;

    if (!apiKey) {
      console.info("[Tarpeeseen Email Demo]", {
        toDonor: body.donorEmail,
        toOrg: body.orgContactEmail,
        need: `${body.quantity} kpl – ${body.needTitle}`,
        deliverySummary,
        cancelUrl,
      });

      return NextResponse.json({
        sent: false,
        mode: "log",
        cancelUrl,
      });
    }

    const resend = new Resend(apiKey);

    const donorHtml = `
      <div style="font-family: sans-serif; color: #0f172a; max-width: 560px; line-height: 1.5;">
        <h2 style="color: #047857;">Kiitos lahjoituslupauksesta, ${body.donorName}!</h2>
        <p>Olet luvannut toimittaa <strong>${body.quantity} kpl – ${body.needTitle}</strong> järjestölle <strong>${body.orgName}</strong>.</p>
        <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 10px; padding: 14px; margin: 16px 0;">
          <strong>Toimitusohje:</strong><br/>
          ${deliverySummary}
        </div>
        ${
          cancelUrl
            ? `<p style="font-size: 13px; color: #475569;">Jos et pääsekään toimittamaan lahjoitusta, voit perua lupauksen yhdellä klikkauksella tästä:<br/><a href="${cancelUrl}">${cancelUrl}</a></p>`
            : ""
        }
        <p style="font-size: 12px; color: #64748b;">Ystävällisin terveisin,<br/>Tarpeeseen – Espoo</p>
      </div>
    `;

    const orgHtml = `
      <div style="font-family: sans-serif; color: #0f172a; max-width: 560px; line-height: 1.5;">
        <h2 style="color: #047857;">Uusi lahjoituslupaus!</h2>
        <p><strong>${body.donorName}</strong> (${body.donorEmail}) on luvannut toimittaa:</p>
        <ul>
          <li><strong>Tarve:</strong> ${body.quantity} kpl – ${body.needTitle}</li>
          <li><strong>Toimitustapa:</strong> ${deliverySummary}</li>
          ${body.deliveryNote ? `<li><strong>Lisätieto:</strong> ${body.deliveryNote}</li>` : ""}
        </ul>
        <p style="font-size: 13px; color: #475569;">Voit kuitata lähetyksen vastaanotetuksi järjestön hallintanäkymässä.</p>
      </div>
    `;

    await Promise.all([
      resend.emails.send({
        from: fromEmail,
        to: body.donorEmail,
        subject: `Kiitos lupauksesta: ${body.needTitle} (${body.orgName})`,
        html: donorHtml,
      }),
      resend.emails.send({
        from: fromEmail,
        to: body.orgContactEmail,
        subject: `Uusi lahjoituslupaus: ${body.quantity} kpl – ${body.needTitle}`,
        html: orgHtml,
      }),
    ]);

    return NextResponse.json({ sent: true, mode: "resend", cancelUrl });
  } catch (err) {
    console.error("Email notify error:", err);
    return NextResponse.json(
      { error: "Sähköposti-ilmoituksen lähetys epäonnistui." },
      { status: 500 }
    );
  }
}
