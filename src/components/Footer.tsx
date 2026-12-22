"use client";

import Link from "next/link";
import { useTarpeeseen } from "@/lib/store";
import { RotateCcw } from "lucide-react";

export function Footer() {
  const { resetDemoData } = useTarpeeseen();

  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 sm:justify-start">
          <p>
            <strong className="font-semibold text-slate-700">Tarpeeseen</strong>{" "}
            – Paikallisten järjestöjen tarvelista.
          </p>
          <Link
            href="/liity"
            className="font-medium text-emerald-700 hover:underline"
          >
            Liity järjestönä
          </Link>
          <Link
            href="/admin"
            className="font-medium text-slate-500 hover:text-slate-800 hover:underline"
          >
            Valvoja
          </Link>
        </div>
        <button
          type="button"
          onClick={resetDemoData}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Palauta testidata
        </button>
      </div>
    </footer>
  );
}
