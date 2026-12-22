"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Organization } from "@/lib/types";

interface EspooMapProps {
  organizations: Organization[];
  selectedOrgId: string | null;
  onSelectOrg: (orgId: string) => void;
  openNeedCounts: Record<string, number>;
}

export default function EspooMap({
  organizations,
  selectedOrgId,
  onSelectOrg,
  openNeedCounts,
}: EspooMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [60.185, 24.735],
      zoom: 12,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current.clear();

    organizations.forEach((org) => {
      const isSelected = org.id === selectedOrgId;
      const count = openNeedCounts[org.id] ?? 0;

      const icon = L.divIcon({
        className: "custom-tarpeeseen-marker",
        html: `<div style="
          display:flex;
          align-items:center;
          justify-content:center;
          padding: 4px 10px;
          border-radius: 9999px;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
          box-shadow: 0 4px 10px rgba(0,0,0,0.18);
          border: 2px solid #ffffff;
          background: ${isSelected ? "#065f46" : "#047857"};
          color: #ffffff;
          transform: ${isSelected ? "scale(1.1)" : "scale(1)"};
          transition: transform 0.15s ease;
        ">${org.district} (${count})</div>`,
        iconSize: [120, 30],
        iconAnchor: [60, 15],
      });

      const marker = L.marker([org.lat, org.lng], { icon })
        .addTo(map)
        .bindPopup(
          `<div style="font-family: sans-serif; min-width: 180px;">
            <strong style="font-size: 13px; color: #0f172a;">${org.name}</strong><br/>
            <span style="font-size: 12px; color: #475569;">${org.address}, ${org.postalCode} ${org.municipality}</span><br/>
            <span style="font-size: 11px; color: #047857; font-weight: 600;">Avoimia tarpeita: ${count}</span>
          </div>`
        );

      marker.on("click", () => {
        onSelectOrg(org.id);
      });

      markersRef.current.set(org.id, marker);
    });
  }, [organizations, selectedOrgId, openNeedCounts, onSelectOrg]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || organizations.length === 0) return;

    if (organizations.length === 1) {
      map.setView([organizations[0].lat, organizations[0].lng], 13, {
        animate: true,
      });
      return;
    }

    const bounds = L.latLngBounds(
      organizations.map((org) => [org.lat, org.lng] as [number, number])
    );
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
  }, [organizations]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedOrgId) return;
    const org = organizations.find((o) => o.id === selectedOrgId);
    if (org) {
      map.panTo([org.lat, org.lng], { animate: true });
      const marker = markersRef.current.get(org.id);
      marker?.openPopup();
    }
  }, [selectedOrgId, organizations]);

  return (
    <div
      ref={containerRef}
      className="h-[420px] w-full rounded-2xl border border-slate-200 shadow-xs lg:h-[560px]"
    />
  );
}
