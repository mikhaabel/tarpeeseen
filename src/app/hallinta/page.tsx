"use client";

import React, { useMemo, useState } from "react";
import {
  PlusCircle,
  CheckCircle2,
  XCircle,
  Package,
  MapPin,
  Building2,
  Flame,
  Clock,
  Mail,
  LogOut,
  Database,
  ShieldAlert,
  Trash2,
  AlertTriangle,
  RefreshCw,
  Lock,
} from "lucide-react";
import { useTarpeeseen } from "@/lib/store";
import { NeedCategory, NeedUrgency } from "@/lib/types";

const CATEGORIES: NeedCategory[] = [
  "Vaatteet",
  "Lastentarvikkeet",
  "Hygienia",
  "Ruoka",
  "Kodin tarvikkeet",
];

export default function AdminPage() {
  const {
    organizations,
    needs,
    pledges,
    postiCodes,
    isHydrated,
    isSupabaseMode,
    dataError,
    user,
    memberOrgIds,
    refreshData,
    signInWithMagicLink,
    signInWithPassword,
    signOut,
    addNeed,
    addPostiCodes,
    deletePostiCode,
    markPledgeDelivered,
    cancelPledge,
  } = useTarpeeseen();

  const availableOrgs = useMemo(() => {
    if (!isSupabaseMode) return organizations;
    return organizations.filter((o) => memberOrgIds.includes(o.id));
  }, [organizations, isSupabaseMode, memberOrgIds]);

  const [selectedOrgId, setSelectedOrgId] = useState<string>("");

  const effectiveOrgId =
    availableOrgs.find((o) => o.id === selectedOrgId)?.id ??
    availableOrgs[0]?.id ??
    "";

  // Login form state
  const [loginMode, setLoginMode] = useState<"password" | "magic">("password");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginSent, setLoginSent] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  // Add need form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<NeedCategory>("Vaatteet");
  const [quantityNeeded, setQuantityNeeded] = useState(5);
  const [urgency, setUrgency] = useState<NeedUrgency>("normal");
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Posti codes form state
  const [rawPostiCodes, setRawPostiCodes] = useState("");
  const [postiFeedback, setPostiFeedback] = useState<string | null>(null);

  const selectedOrg = availableOrgs.find((o) => o.id === effectiveOrgId);

  const orgPostiCodes = useMemo(
    () => postiCodes.filter((c) => c.orgId === selectedOrg?.id),
    [postiCodes, selectedOrg]
  );
  const availablePostiCodes = useMemo(
    () => orgPostiCodes.filter((c) => c.status === "available"),
    [orgPostiCodes]
  );

  const orgNeeds = useMemo(
    () => needs.filter((n) => n.orgId === selectedOrg?.id),
    [needs, selectedOrg]
  );

  const orgPledges = useMemo(
    () => pledges.filter((p) => p.orgId === selectedOrg?.id),
    [pledges, selectedOrg]
  );

  const needById = useMemo(
    () => new Map(needs.map((n) => [n.id, n])),
    [needs]
  );

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim()) return;
    setLoginLoading(true);
    setLoginError(null);

    if (loginMode === "password") {
      const res = await signInWithPassword(loginEmail, loginPassword);
      setLoginLoading(false);
      if (res.error) {
        setLoginError(res.error);
      } else {
        setLoginEmail("");
        setLoginPassword("");
        setLoginSent(false);
      }
      return;
    }

    const res = await signInWithMagicLink(loginEmail);
    setLoginLoading(false);
    if (res.error) {
      setLoginError(res.error);
    } else {
      setLoginSent(true);
    }
  };

  const handleSignOut = async () => {
    setLoginEmail("");
    setLoginPassword("");
    setLoginSent(false);
    setLoginError(null);
    await signOut();
  };

  const handleAddNeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrg || !title.trim() || !description.trim()) return;

    setActionError(null);
    try {
      await addNeed({
        orgId: selectedOrg.id,
        title,
        description,
        category,
        quantityNeeded,
        urgency,
      });

      setTitle("");
      setDescription("");
      setQuantityNeeded(5);
      setUrgency("normal");
      setAddedFeedback(true);
      setTimeout(() => setAddedFeedback(false), 3000);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Tarpeen julkaisu epäonnistui."
      );
    }
  };

  const handleAddPostiCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrg || !rawPostiCodes.trim()) return;
    setActionError(null);
    try {
      const list = rawPostiCodes.split(/[\n,;]+/);
      const { added } = await addPostiCodes(selectedOrg.id, list);
      setRawPostiCodes("");
      setPostiFeedback(
        added > 0
          ? `${added} uutta Posti-koodia lisätty pooliin.`
          : "Kaikki syötetyt koodit olivat jo listalla."
      );
      setTimeout(() => setPostiFeedback(null), 3500);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Koodien lisäys epäonnistui."
      );
    }
  };

  // Supabase mode: loading initial session and memberships
  if (isSupabaseMode && !isHydrated) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center text-sm text-slate-500">
        Ladataan järjestön tietoja...
      </div>
    );
  }

  // Supabase mode: not signed in
  if (isSupabaseMode && !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Building2 className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Järjestön kirjautuminen
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kirjaudu sisään hallitaksesi järjestösi tarpeita ja saapuvia
            lahjoituslupauksia.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setLoginMode("password");
                setLoginError(null);
                setLoginSent(false);
              }}
              className={`rounded-md py-1.5 transition-colors ${
                loginMode === "password"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Salasanalla
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginMode("magic");
                setLoginError(null);
                setLoginSent(false);
              }}
              className={`rounded-md py-1.5 transition-colors ${
                loginMode === "magic"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Magic Link
            </button>
          </div>

          {loginSent ? (
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <p className="font-semibold">Kirjautumislinkki lähetetty!</p>
              <p className="mt-1 text-xs">
                Tarkista sähköpostisi (<strong>{loginEmail}</strong>) ja klikkaa
                linkkiä kirjautuaksesi sisään.
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleLoginSubmit}
              autoComplete="off"
              className="mt-5 space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Järjestön sähköpostiosoite
                </label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    autoComplete="off"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="nimi@jarjesto.fi"
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                  />
                </div>
              </div>

              {loginMode === "password" && (
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Salasana
                  </label>
                  <div className="relative mt-1">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="password"
                      required
                      autoComplete="new-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                    />
                  </div>
                </div>
              )}

              {loginError && (
                <p className="rounded-lg bg-red-50 p-2.5 text-xs font-medium text-red-700">
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-60"
              >
                {loginLoading
                  ? "Kirjaudutaan..."
                  : loginMode === "password"
                  ? "Kirjaudu sisään"
                  : "Lähetä kirjautumislinkki"}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Supabase mode: signed in, but not linked to any org yet
  if (isSupabaseMode && user && availableOrgs.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 text-amber-800">
            <ShieldAlert className="h-5 w-5" />
            <h1 className="text-lg font-bold">
              Tiliä ei ole vielä yhdistetty järjestöön
            </h1>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Olet kirjautunut sisään tunnuksella <strong>{user.email}</strong>{" "}
            (<code className="text-xs">{user.id}</code>), mutta tililläsi ei
            ole vielä jäsenyyttä yhdessäkään järjestössä.
          </p>
          {dataError && (
            <div className="mt-3 rounded-lg bg-red-50 p-3 text-xs font-medium text-red-700">
              Tietokantavirhe: {dataError}
            </div>
          )}
          {memberOrgIds.length > 0 && (
            <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
              Löydetyt jäsenyydet: <code>{memberOrgIds.join(", ")}</code> –
              varmista, että vastaava <code>id</code> löytyy myös{" "}
              <code>organizations</code>-taulusta (aja{" "}
              <code>supabase/seed.sql</code>).
            </div>
          )}
          <p className="mt-3 text-xs text-slate-500">
            Yhdistä käyttäjä järjestöön ajamalla tämä SQL-komento Supabasen SQL
            Editorissa:
          </p>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-emerald-300">
{`insert into public.org_members (user_id, org_id, role)
values ('${user.id}', 'org-leppavaara', 'admin')
on conflict (user_id, org_id) do nothing;`}
          </pre>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => refreshData()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Tarkista jäsenyys uudelleen
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Kirjaudu ulos
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {!isSupabaseMode && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900">
          <Database className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>
            <strong>Paikallinen demo-tila:</strong> tiedot tallentuvat selaimeen.
            Lisää Supabase-avaimet tiedostoon <code>.env.local</code>{" "}
            aktivoidaksesi pilvitietokannan ja Magic Link -kirjautumisen.
          </span>
        </div>
      )}

      {/* Header & Org switcher */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-700">
            <Building2 className="h-4 w-4" />
            Järjestön hallintanäkymä{" "}
            {isSupabaseMode ? `(${user?.email})` : "(Demo)"}
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
            {selectedOrg?.name}
          </h1>
          <p className="text-xs text-slate-500">
            Y-tunnus: {selectedOrg?.yTunnus} • Posti-sopimus:{" "}
            {selectedOrg?.postiContractId}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {availableOrgs.length > 1 && (
            <div className="sm:w-72">
              <label className="block text-xs font-medium text-slate-600">
                Vaihda hallinnoitavaa järjestöä
              </label>
              <select
                value={effectiveOrgId}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-emerald-600 focus:outline-none"
              >
                {availableOrgs.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.district} – {org.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isSupabaseMode && user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Kirjaudu ulos
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">
          {actionError}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Add new need form */}
        <section className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <PlusCircle className="h-5 w-5 text-emerald-700" />
              Ilmoita uusi tarve
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Tarve ilmestyy heti lahjoittajien tarvelistalle ja Espoon kartalle.
            </p>

            <form onSubmit={handleAddNeed} className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Mitä tarvitaan? *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Esim. Lasten kumisaappaat (koot 26–32)"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Kategoria
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as NeedCategory)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    Tarvittava määrä
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={quantityNeeded}
                    onChange={(e) =>
                      setQuantityNeeded(
                        Math.max(1, Number(e.target.value) || 1)
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Kuvaus ja kunto-ohjeet *
                </label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Kerro tarkemmin koosta, kunnosta tai pakkausohjeesta..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-sm text-amber-950">
                <input
                  type="checkbox"
                  checked={urgency === "urgent"}
                  onChange={(e) =>
                    setUrgency(e.target.checked ? "urgent" : "normal")
                  }
                  className="accent-amber-600"
                />
                <Flame className="h-4 w-4 text-amber-600" />
                <span className="font-medium">Merkitse kiireelliseksi</span>
              </label>

              <button
                type="submit"
                className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800"
              >
                Julkaise tarve
              </button>

              {addedFeedback && (
                <p className="flex items-center gap-1.5 rounded-lg bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  Uusi tarve julkaistu! Löydät sen nyt myös Tarvelistalta.
                </p>
              )}
            </form>
          </div>

          {/* Posti code pool management */}
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Package className="h-5 w-5 text-emerald-700" />
                Postin Helposti-koodit
              </h2>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                Vapaana: {availablePostiCodes.length} kpl
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Liitä järjestön ennakkoon maksamia Posti-koodeja (yksi per rivi).
              Järjestelmä jakaa yhden vapaan koodin kullekin Posti-lahjoittajalle.
            </p>

            {availablePostiCodes.length < 3 && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  Vapaita koodeja on alle 3 kpl. Jos pooli tyhjenee, käytetään
                  järjestön yleistä sopimustunnusta ({selectedOrg?.postiContractId}).
                </span>
              </div>
            )}

            <form onSubmit={handleAddPostiCodes} className="mt-3 space-y-2.5">
              <textarea
                rows={3}
                value={rawPostiCodes}
                onChange={(e) => setRawPostiCodes(e.target.value)}
                placeholder={"HP-8841-1029\nHP-8841-1030"}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
              <button
                type="submit"
                className="w-full rounded-lg border border-emerald-700 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
              >
                Lisää koodit pooliin
              </button>
              {postiFeedback && (
                <p className="text-xs font-semibold text-emerald-700">
                  {postiFeedback}
                </p>
              )}
            </form>

            {availablePostiCodes.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-semibold text-slate-600">
                  Vapaat koodit ({availablePostiCodes.length})
                </p>
                <div className="mt-1.5 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                  {availablePostiCodes.map((pc) => (
                    <span
                      key={pc.id}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs text-slate-800"
                    >
                      {pc.code}
                      <button
                        type="button"
                        onClick={() => deletePostiCode(pc.id)}
                        className="text-slate-400 hover:text-red-600"
                        title="Poista koodi"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Incoming pledges & active needs */}
        <section className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="text-lg font-bold text-slate-900">
              Saapuvat lahjoituslupaukset ({orgPledges.length})
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Kuittaa lähetys vastaanotetuksi, kun Posti-paketti on saapunut tai
              lahjoittaja on tuonut tavaran.
            </p>

            {orgPledges.length === 0 ? (
              <p className="mt-4 rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                Ei vielä kirjattuja lahjoituslupauksia tälle järjestölle.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {orgPledges.map((pledge) => {
                  const need = needById.get(pledge.needId);
                  return (
                    <div
                      key={pledge.id}
                      className={`rounded-xl border p-4 ${
                        pledge.status === "delivered"
                          ? "border-emerald-200 bg-emerald-50/40"
                          : pledge.status === "cancelled"
                          ? "border-slate-200 bg-slate-50 opacity-65"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {pledge.quantity} kpl –{" "}
                            {need?.title ?? "Poistettu tarve"}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600">
                            Lahjoittaja: <strong>{pledge.donorName}</strong> (
                            {pledge.donorEmail})
                          </p>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            pledge.status === "delivered"
                              ? "bg-emerald-100 text-emerald-800"
                              : pledge.status === "cancelled"
                              ? "bg-slate-200 text-slate-700"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {pledge.status === "delivered" ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Vastaanotettu
                            </>
                          ) : pledge.status === "cancelled" ? (
                            "Peruttu"
                          ) : (
                            <>
                              <Clock className="h-3.5 w-3.5" />
                              Tulossa
                            </>
                          )}
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                        {pledge.deliveryMethod === "posti" ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 font-medium text-emerald-900">
                            <Package className="h-3.5 w-3.5" />
                            Posti Helposti-koodi:{" "}
                            <strong className="font-mono">
                              {pledge.postiCode}
                            </strong>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                            <MapPin className="h-3.5 w-3.5" />
                            Tuodaan toimipisteeseen
                          </span>
                        )}
                      </div>

                      {pledge.deliveryNote && (
                        <p className="mt-2 text-xs italic text-slate-600">
                          &ldquo;{pledge.deliveryNote}&rdquo;
                        </p>
                      )}

                      {pledge.status === "promised" && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => markPledgeDelivered(pledge.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Kuittaa vastaanotetuksi
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelPledge(pledge.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Peruuta lupaus
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="text-lg font-bold text-slate-900">
              Järjestön ilmoitetut tarpeet ({orgNeeds.length})
            </h2>
            <div className="mt-3 divide-y divide-slate-100">
              {orgNeeds.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{item.title}</p>
                    <p className="text-xs text-slate-500">{item.category}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {item.quantityPromised} / {item.quantityNeeded} kpl
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
