"use client";

import React, { useState } from "react";
import {
  X,
  Package,
  MapPin,
  CheckCircle2,
  Copy,
  Check,
  Clock,
  Sparkles,
} from "lucide-react";
import { DeliveryMethod, NeedItem, Organization, Pledge } from "@/lib/types";
import { useTarpeeseen } from "@/lib/store";

interface PledgeModalProps {
  need: NeedItem;
  organization: Organization;
  onClose: () => void;
}

export function PledgeModal({ need, organization, onClose }: PledgeModalProps) {
  const { createPledge } = useTarpeeseen();

  const remaining = Math.max(1, need.quantityNeeded - need.quantityPromised);

  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [deliveryMethod, setDeliveryMethod] =
    useState<DeliveryMethod>("posti");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [createdPledge, setCreatedPledge] = useState<Pledge | null>(null);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!donorName.trim() || !donorEmail.trim()) return;

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const pledge = await createPledge({
        needId: need.id,
        orgId: organization.id,
        donorName,
        donorEmail,
        quantity,
        deliveryMethod,
        deliveryNote,
      });
      setCreatedPledge(pledge);

      // Lähetä sähköposti-ilmoitukset taustalla
      fetch("/api/pledges/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          donorName: pledge.donorName,
          donorEmail: pledge.donorEmail,
          orgName: organization.name,
          orgContactEmail: organization.contactEmail,
          orgAddress: `${organization.address}, ${organization.postalCode} ${organization.municipality}`,
          orgOpeningHours: organization.openingHours,
          needTitle: need.title,
          quantity: pledge.quantity,
          deliveryMethod: pledge.deliveryMethod,
          postiCode: pledge.postiCode,
          deliveryNote: pledge.deliveryNote,
          cancelToken: pledge.cancelToken,
        }),
      }).catch(() => {
        // Sähköpostivirhe ei estä lupauksen vahvistusta
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Lupauksen tallennus epäonnistui."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!createdPledge?.postiCode) return;
    try {
      await navigator.clipboard.writeText(createdPledge.postiCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label="Sulje"
        >
          <X className="h-5 w-5" />
        </button>

        {!createdPledge ? (
          <>
            <div className="pr-8">
              <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                {organization.district} • {organization.name}
              </span>
              <h2 className="mt-2 text-xl font-bold text-slate-900">
                Lupaan toimittaa: {need.title}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Tarve vielä: <strong>{remaining} kpl</strong> (yhteensä{" "}
                {need.quantityNeeded} kpl)
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800">
                  Valitse toimitustapa
                </label>

                <div className="mt-2 space-y-2.5">
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-all ${
                      deliveryMethod === "posti"
                        ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="deliveryMethod"
                      value="posti"
                      checked={deliveryMethod === "posti"}
                      onChange={() => setDeliveryMethod("posti")}
                      className="mt-1 accent-emerald-700"
                    />
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Package className="h-4 w-4 text-emerald-700" />
                        <span className="font-semibold text-slate-900">
                          Postin kautta (Helposti-koodi)
                        </span>
                        <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-[11px] font-semibold text-white">
                          Suositeltu • 0 € sinulle
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        Järjestö maksaa postikulut. Saat heti koodin, jolla voit
                        jättää paketin mihin tahansa Postin automaattiin.
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-all ${
                      deliveryMethod === "dropoff"
                        ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="deliveryMethod"
                      value="dropoff"
                      checked={deliveryMethod === "dropoff"}
                      onChange={() => setDeliveryMethod("dropoff")}
                      className="mt-1 accent-emerald-700"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-slate-700" />
                        <span className="font-semibold text-slate-900">
                          Tuon itse toimipisteeseen
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {organization.address}, {organization.postalCode}{" "}
                        {organization.municipality}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                        <Clock className="h-3 w-3" />
                        {organization.openingHours}
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700">
                    Nimesi *
                  </label>
                  <input
                    type="text"
                    required
                    value={donorName}
                    onChange={(e) => setDonorName(e.target.value)}
                    placeholder="Esim. Matti Meikäläinen"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Määrä (kpl) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(remaining, 20)}
                    required
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Sähköpostiosoite *
                </label>
                <input
                  type="email"
                  required
                  value={donorEmail}
                  onChange={(e) => setDonorEmail(e.target.value)}
                  placeholder="matti@esimerkki.fi"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Lähetämme toimitusohjeet ja peruutuslinkin sähköpostiisi.
                  Tietoja ei julkaista muille.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Lisätieto järjestölle (valinnainen)
                </label>
                <textarea
                  rows={2}
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder={
                    deliveryMethod === "posti"
                      ? "Esim. Lähetän paketin tänään illalla."
                      : "Esim. Tuon torstaina klo 15."
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>

              {errorMsg && (
                <p className="rounded-lg bg-red-50 p-2.5 text-xs font-medium text-red-700">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Peruuta
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  {submitting ? "Tallennetaan..." : "Vahvista lupaus"}
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="py-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="mt-3 text-xl font-bold text-slate-900">
              Kiitos lahjoituslupauksesta, {createdPledge.donorName}!
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Olet luvannut toimittaa{" "}
              <strong>
                {createdPledge.quantity} kpl – {need.title}
              </strong>{" "}
              järjestölle <strong>{organization.name}</strong>.
            </p>

            {createdPledge.deliveryMethod === "posti" &&
            createdPledge.postiCode ? (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                    {createdPledge.postiCode === organization.postiContractId
                      ? "Postin asiakaspalautustunnus (järjestö maksaa kulut)"
                      : "Postin Helposti-koodi (järjestö maksaa kulut)"}
                  </span>
                  <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-emerald-800">
                    {organization.postiContractId}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between rounded-lg border border-emerald-300 bg-white px-4 py-3">
                  <span className="font-mono text-2xl font-bold tracking-wider text-slate-900">
                    {createdPledge.postiCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Kopioitu
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Kopioi
                      </>
                    )}
                  </button>
                </div>

                <ol className="mt-3 list-inside list-decimal space-y-1 text-xs text-slate-700">
                  <li>
                    Pakkaa lahjoitus ja kirjoita koodi{" "}
                    <strong className="font-mono">
                      {createdPledge.postiCode}
                    </strong>{" "}
                    selkeästi paketin päälle.
                  </li>
                  <li>
                    Vie paketti lähimpään Postin pakettiautomaattiin tai
                    toimipisteeseen.
                  </li>
                  <li>
                    Et maksa mitään – postimaksu veloitetaan suoraan järjestön
                    sopimuksesta.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Toimituspaikka (Espoo)
                </p>
                <p className="mt-1 font-semibold text-slate-900">
                  {organization.name}
                </p>
                <p className="text-sm text-slate-700">
                  {organization.address}, {organization.postalCode}{" "}
                  {organization.municipality}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                  <Clock className="h-3.5 w-3.5" />
                  Aukioloajat: {organization.openingHours}
                </p>
              </div>
            )}

            <p className="mt-4 text-xs text-slate-500">
              Vahvistus ja peruutuslinkki on lähetetty osoitteeseen{" "}
              <strong>{createdPledge.donorEmail}</strong>.
              {createdPledge.cancelToken && (
                <>
                  {" "}
                  Voit testata peruutusta myös{" "}
                  <a
                    href={`/peruuta/${createdPledge.cancelToken}`}
                    className="font-medium text-emerald-700 underline"
                  >
                    tästä linkistä
                  </a>
                  .
                </>
              )}
            </p>

            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Takaisin tarvelistaan
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
