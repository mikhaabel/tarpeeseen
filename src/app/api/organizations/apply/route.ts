import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";

interface ApplyPayload {
  name?: string;
  yTunnus?: string;
  municipality?: string;
  district?: string;
  address?: string;
  postalCode?: string;
  openingHours?: string;
  contactEmail?: string;
  applicantEmail?: string;
  description?: string;
  postiContractId?: string;
}

const Y_TUNNUS_REGEX = /^\d{7}-\d$/;
const POSTAL_CODE_REGEX = /^\d{5}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ApplyPayload;

    const name = body.name?.trim() ?? "";
    const yTunnus = body.yTunnus?.trim() ?? "";
    const municipality = body.municipality?.trim() ?? "";
    const district = body.district?.trim() ?? "";
    const address = body.address?.trim() ?? "";
    const postalCode = body.postalCode?.trim() ?? "";
    const openingHours = body.openingHours?.trim() ?? "";
    const contactEmail = body.contactEmail?.trim().toLowerCase() ?? "";
    const applicantEmail = body.applicantEmail?.trim().toLowerCase() ?? "";
    const description = body.description?.trim() ?? "";
    const postiContractId = body.postiContractId?.trim() ?? "";

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: "Syötä järjestön virallinen nimi." },
        { status: 400 }
      );
    }
    if (!Y_TUNNUS_REGEX.test(yTunnus)) {
      return NextResponse.json(
        { error: "Y-tunnuksen tulee olla muodossa 1234567-8." },
        { status: 400 }
      );
    }
    if (!municipality || !district || !address) {
      return NextResponse.json(
        { error: "Täytä paikkakunta, kaupunginosa ja katuosoite." },
        { status: 400 }
      );
    }
    if (!POSTAL_CODE_REGEX.test(postalCode)) {
      return NextResponse.json(
        { error: "Postinumeron tulee sisältää 5 numeroa." },
        { status: 400 }
      );
    }
    if (!openingHours) {
      return NextResponse.json(
        { error: "Ilmoita vastaanottoajat." },
        { status: 400 }
      );
    }
    if (!EMAIL_REGEX.test(contactEmail) || !EMAIL_REGEX.test(applicantEmail)) {
      return NextResponse.json(
        { error: "Tarkista sähköpostiosoitteet." },
        { status: 400 }
      );
    }
    if (!description || description.length < 10) {
      return NextResponse.json(
        { error: "Kirjoita lyhyt kuvaus järjestön toiminnasta (väh. 10 merkkiä)." },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    let savedInDb = false;

    if (supabaseUrl && supabaseAnonKey) {
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      const { error } = await supabase
        .from("organization_applications")
        .insert({
          name,
          y_tunnus: yTunnus,
          municipality,
          district,
          address,
          postal_code: postalCode,
          opening_hours: openingHours,
          contact_email: contactEmail,
          applicant_email: applicantEmail,
          description,
          posti_contract_id: postiContractId,
          status: "pending",
        });

      if (error) {
        return NextResponse.json(
          { error: `Hakemuksen tallennus epäonnistui: ${error.message}` },
          { status: 500 }
        );
      }
      savedInDb = true;
    }

    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail =
      process.env.EMAIL_FROM ?? "Tarpeeseen <onboarding@resend.dev>";
    const adminEmail = process.env.ADMIN_EMAIL;
    const { origin } = new URL(request.url);
    const adminUrl = `${origin}/admin`;

    if (apiKey && adminEmail) {
      const resend = new Resend(apiKey);
      await resend.emails.send({
        from: fromEmail,
        to: adminEmail,
        subject: `Uusi järjestöhakemus: ${name} (${municipality})`,
        html: `
          <div style="font-family: sans-serif; color: #0f172a; max-width: 560px; line-height: 1.5;">
            <h2 style="color: #047857;">Uusi järjestöhakemus</h2>
            <p><strong>${name}</strong> (Y-tunnus: ${yTunnus}) on hakenut mukaan Tarpeeseen-alustalle.</p>
            <ul>
              <li><strong>Alue:</strong> ${district}, ${municipality}</li>
              <li><strong>Osoite:</strong> ${address}, ${postalCode}</li>
              <li><strong>Yhteyshenkilö:</strong> ${applicantEmail}</li>
              <li><strong>Julkinen sähköposti:</strong> ${contactEmail}</li>
            </ul>
            <p><a href="${adminUrl}">Avaa valvojan hallintanäkymä</a></p>
          </div>
        `,
      });
    } else {
      console.info("[Tarpeeseen Application]", {
        savedInDb,
        name,
        yTunnus,
        municipality,
        district,
        applicantEmail,
        adminUrl,
      });
    }

    return NextResponse.json({
      ok: true,
      mode: savedInDb ? "supabase" : "demo",
    });
  } catch (err) {
    console.error("Organization application error:", err);
    return NextResponse.json(
      { error: "Hakemuksen käsittely epäonnistui." },
      { status: 500 }
    );
  }
}
