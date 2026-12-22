"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  ArrowLeft,
  Send,
} from "lucide-react";

interface FormState {
  name: string;
  yTunnus: string;
  municipality: string;
  district: string;
  address: string;
  postalCode: string;
  openingHours: string;
  contactEmail: string;
  applicantEmail: string;
  description: string;
  postiContractId: string;
}

const INITIAL_FORM: FormState = {
  name: "",
  yTunnus: "",
  municipality: "",
  district: "",
  address: "",
  postalCode: "",
  openingHours: "",
  contactEmail: "",
  applicantEmail: "",
  description: "",
  postiContractId: "",
};

export default function JoinPage() {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const updateField = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/organizations/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok || !data.ok) {
        setError(data.error ?? "Hakemuksen lähettäminen epäonnistui.");
        return;
      }

      setSubmitted(true);
      setForm(INITIAL_FORM);
    } catch {
      setError("Verkkovirhe. Yritä hetken kuluttua uudelleen.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            Hakemus lähetetty!
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Kiitos ilmoittautumisesta. Tarkistamme järjestön tiedot ja
            Y-tunnuksen ennen julkaisua, jotta lahjoittajat voivat luottaa
            varmennettuihin kohteisiin. Olemme sinuun yhteydessä
            sähköpostitse.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Palaa tarvelistaan
            </Link>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Lähetä toinen hakemus
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:text-emerald-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Takaisin tarvelistaan
        </Link>
        <div className="mt-3 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Liity järjestönä Tarpeeseen-alustalle
            </h1>
            <p className="text-sm text-slate-600">
              Julkaise ajankohtaisia tavaratarpeita maksutta paikallisille
              lahjoittajille.
            </p>
          </div>
        </div>
      </div>

      <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs leading-relaxed text-emerald-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <p>
          <strong>Luottamus ensin:</strong> Alustan valvoja varmistaa jokaisen
          uuden järjestön Y-tunnuksen ja yhdistysrekisteritiedot ennen kuin
          järjestön tarpeet näkyvät julkisesti.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
      >
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="org-name"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Järjestön virallinen nimi *
            </label>
            <input
              id="org-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="Esim. Lauttasaaren Lähimmäisapu ry"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label
              htmlFor="org-ytunnus"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Y-tunnus *
            </label>
            <input
              id="org-ytunnus"
              type="text"
              required
              value={form.yTunnus}
              onChange={(e) => updateField("yTunnus", e.target.value)}
              placeholder="1234567-8"
              pattern="\d{7}-\d"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label
              htmlFor="org-municipality"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Paikkakunta *
            </label>
            <input
              id="org-municipality"
              type="text"
              required
              value={form.municipality}
              onChange={(e) => updateField("municipality", e.target.value)}
              placeholder="Esim. Espoo, Helsinki, Vantaa"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label
              htmlFor="org-district"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Kaupunginosa / alue *
            </label>
            <input
              id="org-district"
              type="text"
              required
              value={form.district}
              onChange={(e) => updateField("district", e.target.value)}
              placeholder="Esim. Kallio"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label
              htmlFor="org-postal"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Postinumero *
            </label>
            <input
              id="org-postal"
              type="text"
              required
              value={form.postalCode}
              onChange={(e) => updateField("postalCode", e.target.value)}
              placeholder="00530"
              pattern="\d{5}"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="org-address"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Vastaanottopisteen katuosoite *
            </label>
            <input
              id="org-address"
              type="text"
              required
              value={form.address}
              onChange={(e) => updateField("address", e.target.value)}
              placeholder="Esim. Kolmas linja 14"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="org-hours"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Vastaanottoajat *
            </label>
            <input
              id="org-hours"
              type="text"
              required
              value={form.openingHours}
              onChange={(e) => updateField("openingHours", e.target.value)}
              placeholder="Esim. Ma–Pe 9:00–16:00"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label
              htmlFor="org-contact-email"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Julkinen yhteyssähköposti *
            </label>
            <input
              id="org-contact-email"
              type="email"
              required
              value={form.contactEmail}
              onChange={(e) => updateField("contactEmail", e.target.value)}
              placeholder="lahjoitukset@jarjesto.fi"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label
              htmlFor="org-applicant-email"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Hakijan / ylläpitäjän sähköposti *
            </label>
            <input
              id="org-applicant-email"
              type="email"
              required
              value={form.applicantEmail}
              onChange={(e) => updateField("applicantEmail", e.target.value)}
              placeholder="nimi@jarjesto.fi"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="org-posti"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Postin sopimus- / palautustunnus (valinnainen)
            </label>
            <input
              id="org-posti"
              type="text"
              value={form.postiContractId}
              onChange={(e) => updateField("postiContractId", e.target.value)}
              placeholder="Voit lisätä myös myöhemmin hallintanäkymässä"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="org-description"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Lyhyt kuvaus toiminnasta *
            </label>
            <textarea
              id="org-description"
              required
              rows={3}
              value={form.description}
              onChange={(e) => updateField("description", e.target.value)}
              placeholder="Kerro kenelle ja millaista apua järjestönne tarjoaa."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Link
            href="/"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Peruuta
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {submitting ? "Lähetetään..." : "Lähetä hakemus"}
          </button>
        </div>
      </form>
    </div>
  );
}
