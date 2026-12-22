"use client";

import React, { Suspense, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  MapPin,
  Clock,
  Package,
  ShieldCheck,
  Mail,
  Flame,
} from "lucide-react";
import { useTarpeeseen } from "@/lib/store";
import { NeedItem } from "@/lib/types";
import { PledgeModal } from "@/components/PledgeModal";

const EspooMap = dynamic(() => import("@/components/EspooMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] w-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-sm text-slate-500 lg:h-[560px]">
      Ladataan karttaa...
    </div>
  ),
});

function MapPageContent() {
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

  const visibleOrganizations = useMemo(() => {
    if (selectedMunicipality === "Kaikki") return organizations;
    return organizations.filter((o) => o.municipality === selectedMunicipality);
  }, [organizations, selectedMunicipality]);

  const [selectedOrgId, setSelectedOrgId] = useState<string>(
    visibleOrganizations[0]?.id ?? ""
  );
  const [activeNeed, setActiveNeed] = useState<NeedItem | null>(null);

  const handleMunicipalityChange = (nextMunicipality: string) => {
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
    const nextOrgs =
      nextMunicipality === "Kaikki"
        ? organizations
        : organizations.filter((o) => o.municipality === nextMunicipality);
    setSelectedOrgId(nextOrgs[0]?.id ?? "");
  };

  const openNeedCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    organizations.forEach((o) => {
      counts[o.id] = needs.filter(
        (n) => n.orgId === o.id && n.quantityPromised < n.quantityNeeded
      ).length;
    });
    return counts;
  }, [organizations, needs]);

  const selectedOrg =
    visibleOrganizations.find((o) => o.id === selectedOrgId) ??
    visibleOrganizations[0];

  const selectedOrgNeeds = useMemo(
    () =>
      needs.filter(
        (n) => n.orgId === selectedOrg?.id && n.quantityPromised < n.quantityNeeded
      ),
    [needs, selectedOrg]
  );

  const activeOrg = activeNeed
    ? organizations.find((o) => o.id === activeNeed.orgId)
    : undefined;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Toimipisteet & vastaanottopaikat
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Voit lähettää lahjoituksen ilmaiseksi{" "}
            <strong>Postin Helposti-koodilla</strong> mistä tahansa automaatista
            tai tuoda tavarat suoraan alla näkyviin toimipisteisiin.
          </p>
        </div>

        <select
          value={selectedMunicipality}
          onChange={(e) => handleMunicipalityChange(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-600 focus:outline-none sm:w-52"
          aria-label="Suodata kartan paikkakunta"
        >
          {municipalities.map((m) => (
            <option key={m} value={m}>
              {m === "Kaikki" ? "Kaikki paikkakunnat" : m}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <EspooMap
            organizations={visibleOrganizations}
            selectedOrgId={selectedOrg?.id ?? null}
            onSelectOrg={setSelectedOrgId}
            openNeedCounts={openNeedCounts}
          />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* Organization selector pills */}
          <div className="flex flex-wrap gap-2">
            {visibleOrganizations.map((org) => (
              <button
                key={org.id}
                type="button"
                onClick={() => setSelectedOrgId(org.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  org.id === selectedOrg?.id
                    ? "bg-emerald-700 text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {selectedMunicipality === "Kaikki"
                  ? `${org.district}, ${org.municipality}`
                  : org.district}{" "}
                ({openNeedCounts[org.id] ?? 0})
              </button>
            ))}
          </div>

          {selectedOrg && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Varmennettu järjestö • {selectedOrg.district}
                  </span>
                  <h2 className="mt-2 text-lg font-bold text-slate-900">
                    {selectedOrg.name}
                  </h2>
                </div>
              </div>

              <p className="mt-2 text-sm text-slate-600">
                {selectedOrg.description}
              </p>

              <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700">
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>
                    {selectedOrg.address}, {selectedOrg.postalCode}{" "}
                    {selectedOrg.municipality}
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <Clock className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>Vastaanotto: {selectedOrg.openingHours}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Package className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>
                    Posti-sopimus: <strong>{selectedOrg.postiContractId}</strong>{" "}
                    (0 € lähettäjälle)
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{selectedOrg.contactEmail}</span>
                </p>
              </div>

              <div className="mt-5">
                <h3 className="text-sm font-bold text-slate-900">
                  Avoimet tarpeet tässä toimipisteessä ({selectedOrgNeeds.length})
                </h3>

                {selectedOrgNeeds.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    Kaikki tämän toimipisteen tarpeet on tällä hetkellä luvattu!
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-2.5">
                    {selectedOrgNeeds.map((need) => {
                      const remaining =
                        need.quantityNeeded - need.quantityPromised;
                      return (
                        <li
                          key={need.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {need.urgency === "urgent" && (
                                <Flame className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                              )}
                              <p className="truncate text-sm font-semibold text-slate-900">
                                {need.title}
                              </p>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500">
                              Tarve vielä: {remaining} kpl
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveNeed(need)}
                            className="shrink-0 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                          >
                            Lupaan
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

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

export default function MapPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-slate-500">
          Ladataan karttanäkymää...
        </div>
      }
    >
      <MapPageContent />
    </Suspense>
  );
}
