"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, AlertTriangle, ArrowLeft, XCircle } from "lucide-react";
import { useTarpeeseen } from "@/lib/store";

type CancelResult =
  | { state: "idle" }
  | { state: "loading" }
  | {
      state: "cancelled";
      alreadyCancelled?: boolean;
      needTitle?: string;
      orgName?: string;
    }
  | { state: "error"; message: string };

function CancelPledgeContent() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";
  const { pledges, needs, organizations, cancelPledge, isSupabaseMode } =
    useTarpeeseen();

  const [result, setResult] = useState<CancelResult>({ state: "idle" });

  const localPledge = pledges.find((p) => p.cancelToken === token);
  const localNeed = localPledge
    ? needs.find((n) => n.id === localPledge.needId)
    : undefined;
  const localOrg = localPledge
    ? organizations.find((o) => o.id === localPledge.orgId)
    : undefined;

  const handleConfirmCancel = async () => {
    setResult({ state: "loading" });

    try {
      const res = await fetch("/api/pledges/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      const data = await res.json();

      if (data.mode === "local_demo" || !isSupabaseMode) {
        if (!localPledge) {
          setResult({
            state: "error",
            message: "Lupausta ei löytynyt tällä peruutuslinkillä.",
          });
          return;
        }
        if (localPledge.status === "delivered") {
          setResult({
            state: "error",
            message:
              "Tämä lahjoitus on jo kuitattu vastaanotetuksi, joten sitä ei voi perua.",
          });
          return;
        }
        const wasAlreadyCancelled = localPledge.status === "cancelled";
        if (!wasAlreadyCancelled) {
          await cancelPledge(localPledge.id);
        }
        setResult({
          state: "cancelled",
          alreadyCancelled: wasAlreadyCancelled,
          needTitle: localNeed?.title,
          orgName: localOrg?.name,
        });
        return;
      }

      if (!data.ok) {
        const msg =
          data.reason === "already_delivered"
            ? "Tämä lahjoitus on jo kuitattu vastaanotetuksi, joten sitä ei voi perua."
            : "Lupausta ei löytynyt tai linkki on vanhentunut.";
        setResult({ state: "error", message: msg });
        return;
      }

      setResult({
        state: "cancelled",
        alreadyCancelled: Boolean(data.already_cancelled),
        needTitle: data.need_title,
        orgName: data.org_name,
      });
    } catch {
      setResult({
        state: "error",
        message: "Peruutus epäonnistui. Yritä hetken kuluttua uudelleen.",
      });
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
        {result.state === "idle" || result.state === "loading" ? (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-slate-900">
              Peruuta lahjoituslupaus
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Haluatko varmasti perua lahjoituslupauksesi? Kun perut lupauksen,
              tarve vapautuu heti takaisin muiden lahjoittajien nähtäville.
            </p>

            {localPledge && localNeed && (
              <div className="mt-4 rounded-xl bg-slate-50 p-3 text-left text-xs text-slate-700">
                <p className="font-semibold text-slate-900">
                  {localPledge.quantity} kpl – {localNeed.title}
                </p>
                {localOrg && <p className="mt-0.5">{localOrg.name}</p>}
              </div>
            )}

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                disabled={result.state === "loading"}
                onClick={handleConfirmCancel}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                <XCircle className="h-4 w-4" />
                {result.state === "loading"
                  ? "Perutaan..."
                  : "Kyllä, peruuta lupaus"}
              </button>
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Takaisin tarvelistaan
              </Link>
            </div>
          </>
        ) : result.state === "cancelled" ? (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-slate-900">
              {result.alreadyCancelled
                ? "Lupaus oli jo peruttu"
                : "Lahjoituslupaus peruttu"}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {result.needTitle ? (
                <>
                  Tarve <strong>{result.needTitle}</strong>{" "}
                  {result.orgName ? `(${result.orgName})` : ""} on nyt
                  vapautettu takaisin listalle.
                </>
              ) : (
                "Tarve on nyt vapautettu takaisin listalle."
              )}
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Palaa tarvelistaan
            </Link>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-700">
              <XCircle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-slate-900">
              Peruutus ei onnistunut
            </h1>
            <p className="mt-2 text-sm text-slate-600">{result.message}</p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Palaa tarvelistaan
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function CancelPledgePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-lg px-4 py-12 text-center text-sm text-slate-500">
          Ladataan...
        </div>
      }
    >
      <CancelPledgeContent />
    </Suspense>
  );
}
