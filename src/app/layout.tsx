import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { TarpeeseenProvider } from "@/lib/store";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Tarpeeseen – Paikallisten järjestöjen tarvelista",
  description:
    "Auta lähellä asuvia: katso mitä paikalliset järjestöt tarvitsevat juuri nyt ja lupaa toimittaa se helposti Postin kautta tai viemällä paikan päälle.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fi" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#f8faf9] text-slate-900">
        <TarpeeseenProvider>
          <Suspense fallback={null}>
            <Navbar />
          </Suspense>
          <main className="flex-1">{children}</main>
          <Footer />
        </TarpeeseenProvider>
      </body>
    </html>
  );
}
