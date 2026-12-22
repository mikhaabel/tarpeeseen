"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  ShieldAlert,
  ExternalLink,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Building2,
  Package,
  LogIn,
  Ban,
  RotateCcw,
} from "lucide-react";
import { useTarpeeseen } from "@/lib/store";
import { INITIAL_APPLICATIONS } from "@/lib/mockData";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Organization, OrganizationApplication } from "@/lib/types";

function mapApplicationRow(
  row: Record<string, unknown>
): OrganizationApplication {
  const rawStatus = row.status;
  const status: OrganizationApplication["status"] =
    rawStatus === "approved" || rawStatus === "rejected"
      ? rawStatus
      : "pending";

  return {
    id: String(row.id),
    name: String(row.name),
    yTunnus: String(row.y_tunnus),
    municipality: String(row.municipality),
    district: String(row.district),
    address: String(row.address),
    postalCode: String(row.postal_code),
    lat: row.lat != null ? Number(row.lat) : undefined,
    lng: row.lng != null ? Number(row.lng) : undefined,
    openingHours: String(row.opening_hours),
    contactEmail: String(row.contact_email),
    applicantEmail: String(row.applicant_email),
    description: String(row.description),
    postiContractId: row.posti_contract_id
      ? String(row.posti_contract_id)
      : undefined,
    status,
    rejectionReason: row.rejection_reason
      ? String(row.rejection_reason)
      : undefined,
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : undefined,
    createdOrgId: row.created_org_id ? String(row.created_org_id) : undefined,
    createdAt: String(row.created_at),
  };
}

export default function AdminPage() {
  const {
    organizations,
    needs,
    pledges,
    postiCodes,
    isSupabaseMode,
    user,
    refreshData,
  } = useTarpeeseen();

  const supabase = getSupabaseBrowserClient();

  const [isSuperadmin, setIsSuperadmin] = useState(!isSupabaseMode);
  const [checkingRole, setCheckingRole] = useState(isSupabaseMode);
  const [applications, setApplications] = useState<OrganizationApplication[]>(
    isSupabaseMode ? [] : INITIAL_APPLICATIONS
  );
  const [demoOrgOverrides, setDemoOrgOverrides] = useState<
    Record<string, { verified: boolean; status: Organization["status"] }>
  >({});
  const [actionMessage, setActionMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [municipalityFilter, setMunicipalityFilter] = useState("Kaikki");

  const loadAdminData = useCallback(async () => {
    if (!supabase || !user) {
      setIsSuperadmin(false);
      setCheckingRole(false);
      return;
    }

    setCheckingRole(true);
    const { data: roleRow } = await supabase
      .from("superadmins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    const allowed = Boolean(roleRow);
    setIsSuperadmin(allowed);

    if (allowed) {
      const { data: appRows, error } = await supabase
        .from("organization_applications")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        setActionMessage({
          type: "error",
          text: `Hakemusten lataus epäonnistui: ${error.message}`,
        });
      } else if (appRows) {
        setApplications(appRows.map(mapApplicationRow));
      }
    }
    setCheckingRole(false);
  }, [supabase, user]);

  useEffect(() => {
    if (!isSupabaseMode || !supabase || !user) return;
    let active = true;

    (async () => {
      const { data: roleRow } = await supabase
        .from("superadmins")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!active) return;
      const allowed = Boolean(roleRow);
      setIsSuperadmin(allowed);

      if (allowed) {
        const { data: appRows, error } = await supabase
          .from("organization_applications")
          .select("*")
          .order("created_at", { ascending: false });

        if (!active) return;
        if (error) {
          setActionMessage({
            type: "error",
            text: `Hakemusten lataus epäonnistui: ${error.message}`,
          });
        } else if (appRows) {
          setApplications(appRows.map(mapApplicationRow));
        }
      }
      setCheckingRole(false);
    })();

    return () => {
      active = false;
    };
  }, [isSupabaseMode, supabase, user]);

  const effectiveOrgs = useMemo(() => {
    return organizations.map((org) => {
      const override = demoOrgOverrides[org.id];
      return override ? { ...org, ...override } : org;
    });
  }, [organizations, demoOrgOverrides]);

  const municipalities = useMemo(() => {
    const unique = Array.from(
      new Set(effectiveOrgs.map((o) => o.municipality))
    ).sort((a, b) => a.localeCompare(b, "fi"));
    return ["Kaikki", ...unique];
  }, [effectiveOrgs]);

  const filteredOrgs = useMemo(() => {
    if (municipalityFilter === "Kaikki") return effectiveOrgs;
    return effectiveOrgs.filter((o) => o.municipality === municipalityFilter);
  }, [effectiveOrgs, municipalityFilter]);

  const pendingApps = useMemo(
    () => applications.filter((a) => a.status === "pending"),
    [applications]
  );

  const stats = useMemo(() => {
    const activeOrgs = effectiveOrgs.filter((o) => o.verified).length;
    const openNeeds = needs.filter(
      (n) => n.quantityPromised < n.quantityNeeded
    ).length;
    const delivered = pledges.filter((p) => p.status === "delivered").length;
    const cancelled = pledges.filter((p) => p.status === "cancelled").length;
    return { activeOrgs, openNeeds, delivered, cancelled };
  }, [effectiveOrgs, needs, pledges]);

  const handleApprove = async (app: OrganizationApplication) => {
    setActionMessage(null);
    setBusyId(app.id);
    try {
      if (supabase) {
        const { error } = await supabase.rpc(
          "approve_organization_application",
          {
            p_application_id: app.id,
          }
        );
        if (error) {
          setActionMessage({
            type: "error",
            text: `Hyväksyntä epäonnistui: ${error.message}`,
          });
          return;
        }
        await refreshData();
        await loadAdminData();
      } else {
        setApplications((prev) =>
          prev.map((item) =>
            item.id === app.id
              ? {
                  ...item,
                  status: "approved",
                  reviewedAt: new Date().toISOString(),
                }
              : item
          )
        );
      }

      setActionMessage({
        type: "success",
        text: `Järjestö "${app.name}" hyväksyttiin.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (app: OrganizationApplication) => {
    setActionMessage(null);
    setBusyId(app.id);
    const reason = rejectionReason.trim() || "Tietoja ei voitu varmentaa.";
    try {
      if (supabase) {
        const { error } = await supabase
          .from("organization_applications")
          .update({
            status: "rejected",
            rejection_reason: reason,
            reviewed_at: new Date().toISOString(),
            reviewed_by: user?.id ?? null,
          })
          .eq("id", app.id);

        if (error) {
          setActionMessage({
            type: "error",
            text: `Hylkäys epäonnistui: ${error.message}`,
          });
          return;
        }
        await loadAdminData();
      } else {
        setApplications((prev) =>
          prev.map((item) =>
            item.id === app.id
              ? {
                  ...item,
                  status: "rejected",
                  rejectionReason: reason,
                  reviewedAt: new Date().toISOString(),
                }
              : item
          )
        );
      }

      setRejectingId(null);
      setRejectionReason("");
      setActionMessage({
        type: "success",
        text: `Hakemus "${app.name}" merkittiin hylätyksi.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleOrgStatus = async (org: Organization) => {
    setActionMessage(null);
    setBusyId(org.id);
    const nextVerified = !org.verified;
    const nextStatus: Organization["status"] = nextVerified
      ? "verified"
      : "suspended";

    try {
      if (supabase) {
        const { error } = await supabase
          .from("organizations")
          .update({
            verified: nextVerified,
            status: nextStatus,
            reviewed_at: new Date().toISOString(),
          })
          .eq("id", org.id);

        if (error) {
          setActionMessage({
            type: "error",
            text: `Tilan päivitys epäonnistui: ${error.message}`,
          });
          return;
        }
        await refreshData();
      } else {
        setDemoOrgOverrides((prev) => ({
          ...prev,
          [org.id]: { verified: nextVerified, status: nextStatus },
        }));
      }

      setActionMessage({
        type: "success",
        text: nextVerified
          ? `Järjestö "${org.name}" palautettiin näkyviin.`
          : `Järjestön "${org.name}" näkyvyys keskeytettiin.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  if (isSupabaseMode && !user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
          <h1 className="mt-3 text-xl font-bold text-slate-900">
            Valvojan näkymä vaatii kirjautumisen
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Kirjaudu ensin sisään superadmin-tililläsi hallintanäkymän kautta.
          </p>
          <Link
            href="/hallinta"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <LogIn className="h-4 w-4" />
            Siirry kirjautumaan
          </Link>
        </div>
      </div>
    );
  }

  if (isSupabaseMode && checkingRole) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-slate-500">
        Tarkistetaan valvojan käyttöoikeuksia...
      </div>
    );
  }

  if (isSupabaseMode && !isSuperadmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-xs">
          <ShieldAlert className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="mt-3 text-xl font-bold text-slate-900">
            Ei käyttöoikeutta
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Tililläsi ({user?.email}) ei ole superadmin-oikeuksia. Lisää
            käyttäjätunnisteesi Supabasen <code>public.superadmins</code>
            -tauluun.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Palaa tarvelistaan
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            Alustan valvoja (Superadmin)
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Järjestöjen hyväksyntä ja valvonta
          </h1>
        </div>
        <Link
          href="/liity"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Building2 className="h-4 w-4" />
          Avaa liittymislomake
        </Link>
      </div>

      {!isSupabaseMode && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <strong>Demotila:</strong> Supabase ei ole kytketty, joten muutokset
          tehdään vain selaimen istunnon muistissa.
        </div>
      )}

      {actionMessage && (
        <div
          className={`mb-6 rounded-xl border p-3.5 text-sm font-medium ${
            actionMessage.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {actionMessage.text}
        </div>
      )}

      {/* Summary stats */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-slate-500">Odottavat hakemukset</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">
            {pendingApps.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-slate-500">Aktiiviset järjestöt</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {stats.activeOrgs}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-slate-500">Avoimet tarpeet</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {stats.openNeeds}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-slate-500">Toimitetut / perutut</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {stats.delivered} / {stats.cancelled}
          </p>
        </div>
      </section>

      {/* Pending applications */}
      <section className="mt-8">
        <h2 className="text-lg font-bold text-slate-900">
          Odottavat järjestöhakemukset ({pendingApps.length})
        </h2>

        {pendingApps.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Ei odottavia hakemuksia tällä hetkellä.
          </div>
        ) : (
          <div className="mt-3 space-y-4">
            {pendingApps.map((app) => (
              <article
                key={app.id}
                className="rounded-2xl border border-amber-200 bg-white p-5 shadow-2xs"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold text-slate-900">
                        {app.name}
                      </h3>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        Y-tunnus: {app.yTunnus}
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        {app.district}, {app.municipality}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">{app.description}</p>
                    <p className="text-xs text-slate-500">
                      {app.address}, {app.postalCode} • Vastaanotto:{" "}
                      {app.openingHours}
                    </p>
                    <p className="text-xs text-slate-500">
                      Julkinen s-posti: {app.contactEmail} • Hakija:{" "}
                      {app.applicantEmail}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                    <a
                      href={`https://tietopalvelu.ytj.fi/yritys/${encodeURIComponent(app.yTunnus)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Avaa YTJ-haku
                    </a>
                    <button
                      type="button"
                      disabled={busyId === app.id}
                      onClick={() => handleApprove(app)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Hyväksy
                    </button>
                    <button
                      type="button"
                      disabled={busyId === app.id}
                      onClick={() =>
                        setRejectingId(rejectingId === app.id ? null : app.id)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Hylkää
                    </button>
                  </div>
                </div>

                {rejectingId === app.id && (
                  <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row">
                    <input
                      type="text"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="Hylkäyksen syy (valinnainen)"
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busyId === app.id}
                      onClick={() => handleReject(app)}
                      className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                    >
                      Vahvista hylkäys
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Organizations overview */}
      <section className="mt-10">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-lg font-bold text-slate-900">
            Kaikki järjestöt ({filteredOrgs.length})
          </h2>
          <select
            value={municipalityFilter}
            onChange={(e) => setMunicipalityFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-600 focus:outline-none sm:w-48"
            aria-label="Suodata järjestöt paikkakunnan mukaan"
          >
            {municipalities.map((m) => (
              <option key={m} value={m}>
                {m === "Kaikki" ? "Kaikki paikkakunnat" : m}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Järjestö</th>
                <th className="px-4 py-3">Alue</th>
                <th className="px-4 py-3">Y-tunnus</th>
                <th className="px-4 py-3">Avoimet tarpeet</th>
                <th className="px-4 py-3">Posti-koodit</th>
                <th className="px-4 py-3">Tila</th>
                <th className="px-4 py-3 text-right">Toiminto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrgs.map((org) => {
                const openNeedsCount = needs.filter(
                  (n) =>
                    n.orgId === org.id && n.quantityPromised < n.quantityNeeded
                ).length;
                const availableCodes = postiCodes.filter(
                  (c) => c.orgId === org.id && c.status === "available"
                ).length;
                const lowCodes = availableCodes < 3;

                return (
                  <tr key={org.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{org.name}</p>
                      <p className="text-xs text-slate-500">
                        {org.contactEmail}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {org.district}, {org.municipality}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {org.yTunnus}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {openNeedsCount}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                          lowCodes
                            ? "bg-amber-100 text-amber-900"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {lowCodes ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : (
                          <Package className="h-3 w-3" />
                        )}
                        {availableCodes} vapaana
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          org.verified
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {org.verified ? "Varmennettu" : "Keskeytetty"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={busyId === org.id}
                        onClick={() => handleToggleOrgStatus(org)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                          org.verified
                            ? "border border-red-200 text-red-700 hover:bg-red-50"
                            : "border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                        }`}
                      >
                        {org.verified ? (
                          <>
                            <Ban className="h-3.5 w-3.5" />
                            Keskeytä
                          </>
                        ) : (
                          <>
                            <RotateCcw className="h-3.5 w-3.5" />
                            Palauta
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
