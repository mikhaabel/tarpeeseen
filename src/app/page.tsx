"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  AlertCircle,
  Package,
  MapPin,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  Flame,
} from "lucide-react";
import { useTarpeeseen } from "@/lib/store";
import { NeedCategory, NeedItem } from "@/lib/types";
import { PledgeModal } from "@/components/PledgeModal";

const CATEGORIES: ("Kaikki" | NeedCategory)[] = [
  "Kaikki",
  "Vaatteet",
  "Lastentarvikkeet",
  "Hygienia",
  "Ruoka",
  "Kodin tarvikkeet",
];

function HomePageContent() {
  const { organizations, needs } = useTarpeeseen();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const municipalities = useMemo(() => {
    const unique = Array.from(
      new Set(organizations.map((o) => o.municipality).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, "fi"));
    return ["Kaikki", ...unique];
  }, [organizations]);

  const rawKunta = searchParams.get("kunta")?.trim().toLowerCase() ?? "";
  const selectedMunicipality = useMemo(() => {
    if (!rawKunta || rawKunta === "kaikki") return "Kaikki";
    return (
      municipalities.find((m) => m.toLowerCase() === rawKunta) ?? "Kaikki"
    );
  }, [rawKunta, municipalities]);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<
    "Kaikki" | NeedCategory
  >("Kaikki");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("Kaikki");
  const [onlyUrgent, setOnlyUrgent] = useState(false);
  const [activeNeed, setActiveNeed] = useState<NeedItem | null>(null);

  const handleMunicipalityChange = (nextMunicipality: string) => {
    setSelectedDistrict("Kaikki");
    const params = new URLSearchParams(searchParams.toString());
    if (nextMunicipality === "Kaikki") {
      params.delete("kunta");
    } else {
      params.set("kunta", nextMunicipality.toLowerCase());
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  };

  const orgById = useMemo(() => {
    const map = new Map(organizations.map((o) => [o.id, o]));
    return map;
  }, [organizations]);

  const districts = useMemo(() => {
    const scopedOrgs =
      selectedMunicipality === "Kaikki"
        ? organizations
        : organizations.filter((o) => o.municipality === selectedMunicipality);
    const unique = Array.from(new Set(scopedOrgs.map((o) => o.district))).sort(
      (a, b) => a.localeCompare(b, "fi")
    );
    return ["Kaikki", ...unique];
  }, [organizations, selectedMunicipality]);

  const filteredNeeds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return needs
      .filter((item) => {
        const org = orgById.get(item.orgId);
        if (!org) return false;
        if (
          selectedMunicipality !== "Kaikki" &&
          org.municipality !== selectedMunicipality
        )
          return false;
        if (selectedCategory !== "Kaikki" && item.category !== selectedCategory)
          return false;
        if (selectedDistrict !== "Kaikki" && org.district !== selectedDistrict)
          return false;
        if (onlyUrgent && item.urgency !== "urgent") return false;
        if (q) {
          const haystack =
            `${item.title} ${item.description} ${org.name} ${org.district} ${org.municipality}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aRemaining = a.quantityNeeded - a.quantityPromised;
        const bRemaining = b.quantityNeeded - b.quantityPromised;
        if (aRemaining <= 0 && bRemaining > 0) return 1;
        if (bRemaining <= 0 && aRemaining > 0) return -1;
        if (a.urgency === "urgent" && b.urgency !== "urgent") return -1;
        if (b.urgency === "urgent" && a.urgency !== "urgent") return 1;
        return 0;
      });
  }, [
    needs,
    orgById,
    selectedMunicipality,
    selectedCategory,
    selectedDistrict,
    onlyUrgent,
    search,
  ]);

  const stats = useMemo(() => {
    const scopedNeeds =
      selectedMunicipality === "Kaikki"
        ? needs
        : needs.filter(
            (n) => orgById.get(n.orgId)?.municipality === selectedMunicipality
          );
    const totalNeeded = scopedNeeds.reduce(
      (sum, n) => sum + n.quantityNeeded,
      0
    );
    const totalPromised = scopedNeeds.reduce(
      (sum, n) => sum + Math.min(n.quantityPromised, n.quantityNeeded),
      0
    );
    const urgentCount = scopedNeeds.filter(
      (n) => n.urgency === "urgent" && n.quantityPromised < n.quantityNeeded
    ).length;
    return { totalNeeded, totalPromised, urgentCount };
  }, [needs, orgById, selectedMunicipality]);

  const activeOrg = activeNeed ? orgById.get(activeNeed.orgId) : undefined;
  const areaLabel =
    selectedMunicipality === "Kaikki" ? "Suomessa" : selectedMunicipality;
  const scopedOrgCount =
    selectedMunicipality === "Kaikki"
      ? organizations.length
      : organizations.filter((o) => o.municipality === selectedMunicipality)
          .length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Hero */}
      <section className="rounded-2xl border border-emerald-900/10 bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
              <MapPin className="h-3.5 w-3.5" />
              {selectedMunicipality === "Kaikki"
                ? `${municipalities.length - 1} paikkakuntaa`
                : selectedMunicipality}{" "}
              • {scopedOrgCount} varmennettua järjestöä
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Auta lähellä – toimita juuri sitä, mitä nyt tarvitaan
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-emerald-50 sm:text-base">
              Järjestöt ilmoittavat puuttuvat tarvikkeet reaaliajassa. Voit
              luvata toimituksen ja lähettää sen{" "}
              <strong className="font-semibold text-white">
                ilmaiseksi Postin Helposti-koodilla
              </strong>{" "}
              (järjestö maksaa postikulut) tai tuoda suoraan toimipisteeseen.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                href={
                  selectedMunicipality === "Kaikki"
                    ? "/kartta"
                    : `/kartta?kunta=${encodeURIComponent(selectedMunicipality.toLowerCase())}`
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-emerald-900 shadow-xs transition-colors hover:bg-emerald-50"
              >
                <MapPin className="h-4 w-4" />
                Katso toimipisteet kartalla
              </Link>
              <Link
                href="/hallinta"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/20"
              >
                Järjestön hallintanäkymä
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4 lg:w-80 lg:shrink-0 lg:grid-cols-1">
            <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur-xs">
              <p className="text-xs text-emerald-100">Kiireellisiä tarpeita</p>
              <p className="mt-0.5 text-2xl font-bold">{stats.urgentCount}</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur-xs">
              <p className="text-xs text-emerald-100">Luvattu / tarve</p>
              <p className="mt-0.5 text-2xl font-bold">
                {stats.totalPromised} / {stats.totalNeeded} kpl
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur-xs">
              <p className="text-xs text-emerald-100">Lähetys Postilla</p>
              <p className="mt-0.5 text-lg font-bold">0 € lahjoittajalle</p>
            </div>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Etsi tarvetta tai järjestöä (esim. talvihaalari, rattaat, Leppävaara)..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedMunicipality}
              onChange={(e) => handleMunicipalityChange(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-600 focus:outline-none"
              aria-label="Suodata paikkakunnan mukaan"
            >
              {municipalities.map((m) => (
                <option key={m} value={m}>
                  {m === "Kaikki" ? "Kaikki paikkakunnat" : m}
                </option>
              ))}
            </select>

            <select
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-600 focus:outline-none"
              aria-label="Suodata kaupunginosan mukaan"
            >
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d === "Kaikki"
                    ? selectedMunicipality === "Kaikki"
                      ? "Kaikki alueet"
                      : `Kaikki alueet (${selectedMunicipality})`
                    : d}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyUrgent((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                onlyUrgent
                  ? "border-amber-500 bg-amber-50 text-amber-900"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Flame className="h-4 w-4 text-amber-600" />
              Vain kiireelliset
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                selectedCategory === cat
                  ? "bg-emerald-700 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Needs List */}
      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            Ajankohtaiset tarpeet ({areaLabel}) ({filteredNeeds.length})
          </h2>
        </div>

        {filteredNeeds.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 font-semibold text-slate-800">
              Hakuehdoilla ei löytynyt tarpeita.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Kokeile tyhjentää hakusana tai valita kaikki kategoriat.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredNeeds.map((item) => {
              const org = orgById.get(item.orgId);
              if (!org) return null;
              const remaining = Math.max(
                0,
                item.quantityNeeded - item.quantityPromised
              );
              const progressPct = Math.min(
                100,
                Math.round((item.quantityPromised / item.quantityNeeded) * 100)
              );
              const isFulfilled = remaining === 0;

              return (
                <article
                  key={item.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-2xs transition-shadow hover:shadow-md ${
                    isFulfilled
                      ? "border-emerald-200 bg-emerald-50/30"
                      : item.urgency === "urgent"
                      ? "border-amber-200"
                      : "border-slate-200"
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {item.category}
                        </span>
                        {item.urgency === "urgent" && !isFulfilled && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                            <Flame className="h-3 w-3 text-amber-600" />
                            Kiireellinen
                          </span>
                        )}
                        {isFulfilled && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            Tarve täynnä
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-medium text-slate-500">
                        {selectedMunicipality === "Kaikki"
                          ? `${org.district}, ${org.municipality}`
                          : org.district}
                      </span>
                    </div>

                    <h3 className="mt-3 text-lg font-bold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {item.description}
                    </p>

                    <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <ShieldCheck className="h-4 w-4 text-emerald-700" />
                      <span>{org.name}</span>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">
                        Luvattu {item.quantityPromised} / {item.quantityNeeded}{" "}
                        kpl
                      </span>
                      <span
                        className={`font-semibold ${
                          isFulfilled ? "text-emerald-700" : "text-slate-600"
                        }`}
                      >
                        {isFulfilled
                          ? "Kaikki luvattu!"
                          : `Vielä ${remaining} kpl puuttuu`}
                      </span>
                    </div>

                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isFulfilled ? "bg-emerald-600" : "bg-emerald-500"
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-1 font-medium text-emerald-800">
                          <Package className="h-3.5 w-3.5" />
                          Posti 0 €
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 font-medium text-slate-700">
                          <MapPin className="h-3.5 w-3.5" />
                          Tai tuo itse
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={isFulfilled}
                        onClick={() => setActiveNeed(item)}
                        className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                          isFulfilled
                            ? "cursor-not-allowed bg-slate-200 text-slate-500"
                            : "bg-emerald-700 text-white shadow-xs hover:bg-emerald-800"
                        }`}
                      >
                        {isFulfilled ? "Täynnä" : "Lupaan toimittaa"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {activeNeed && activeOrg && (
        <PledgeModal
          need={activeNeed}
          organization={activeOrg}
          onClose={() => setActiveNeed(null)}
        />
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-slate-500">
          Ladataan tarvelistaa...
        </div>
      }
    >
      <HomePageContent />
    </Suspense>
  );
}
