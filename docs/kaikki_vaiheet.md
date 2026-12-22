# Tarpeeseen – Sovelluksen kehitysvaiheet

Tämä dokumentti kokoaa **Tarpeeseen**-web-sovelluksen kehityspolun paikallisesta prototyypistä valtakunnalliseksi hyväntekeväisyysalustaksi.

---

## Vaihe 0: Paikallinen web-prototyyppi (Espoo) — VALMIS
- Next.js (App Router, TypeScript, Tailwind CSS) -sovellus Espoon testidatalla.
- **Tarvelista lahjoittajalle (`/`):** Haku, kategoriat, kaupunginosat, kiireellisyys ja *"Lupaan toimittaa"* -toiminto.
- **Toimitustavat:** Ensisijaisena ilmainen **Postin Helposti-koodi** (järjestö maksaa kulut), toissijaisena vienti suoraan järjestön toimipisteeseen.
- **Kartta & Toimipisteet (`/kartta`):** Interaktiivinen OpenStreetMap/Leaflet-kartta Espoon pisteistä.
- **Järjestön hallinta (`/hallinta`):** Uusien tarpeiden lisäys ja lupausten kuittaaminen vastaanotetuksi (`localStorage`-tallennuksella).

---

## Vaihe 1: Oikea tietokanta ja järjestöjen kirjautuminen (0 €/kk) — VALMIS
*(Tarkempi suunnitelma: [vaihe1_supabase_suunnitelma.md](./vaihe1_supabase_suunnitelma.md))*
- **Supabase (PostgreSQL) + RLS:** Taulut `organizations`, `org_members`, `needs` ja `pledges` sekä atomiset SQL-funktiot (`create_pledge`, `cancel_pledge`).
- **Tietosuoja:** Lahjoittajien yhteystiedot näkyvät vain vastaanottavalle järjestölle.
- **Magic Link -kirjautuminen:** Järjestöt kirjautuvat `/hallinta`-näkymään sähköpostilinkillä ilman salasanoja.
- **Joustava kehitys:** Toimii Supabasella kun `.env.local` on asetettu, ja muuten paikallisella testidatalla.

---

## Vaihe 2: Sähköposti-ilmoitukset ja peruutuslinkki — VALMIS
*(Tarkempi suunnitelma: [vaihe2_sahkoposti_suunnitelma.md](./vaihe2_sahkoposti_suunnitelma.md))*
- Ilmaisen sähköpostipalvelun (esim. **Resend**, 3 000 viestiä/kk ilmaiseksi) kytkeminen.
- **Vahvistus lahjoittajalle:** Sähköposti, joka sisältää Postin Helposti-koodin (tai toimitusosoitteen) sekä yhden klikkauksen peruutuslinkin.
- **Ilmoitus järjestölle:** Sähköposti heti, kun uusi lahjoituslupaus tehdään.

---

## Vaihe 3: Posti-prosessin viimeistely ja Espoo-pilotti — VALMIS
*(Tarkempi suunnitelma: [vaihe3_posti_ja_pilotti_suunnitelma.md](./vaihe3_posti_ja_pilotti_suunnitelma.md))*
- **Kevyt alku ilman raskasta Posti-APIa:** Järjestö voi syöttää hallintanäkymään oman Postin sopimus- tai palautuskoodin, joka jaetaan lahjoittajille. *(Myöhemmin voidaan liittää Postin virallinen API.)*
- **Julkaisu nettiin (0 €/kk):** Julkaisu **Cloudflare Pages**- tai **Vercel**-palveluun.
- **Oikea pilotti:** 2–3 espoolaisen järjestön rekrytointi testaamaan palvelua ja palautteen kerääminen.

---

## Vaihe 4: Luottamus, automaatio ja laajennus
*(Tarkempi suunnitelma: [vaihe4_luottamus_automaatio_ja_laajennus_suunnitelma.md](./vaihe4_luottamus_automaatio_ja_laajennus_suunnitelma.md))*
- **Järjestöjen hyväksyntä:** Superadmin-näkymä uusien järjestöjen varmistamiseen (Y-tunnus / yhdistysrekisteri).
- **Automaattiset muistutukset:** Muistutusviesti lahjoittajalle, jos luvattua lähetystä ei ole kuitattu saapuneeksi esim. 5 päivässä, tai tarpeen automaattinen vapautus.
- **Uudet paikkakunnat ja PWA:** Laajennus Espoosta Helsinkiin, Vantaalle ja muualle Suomeen sekä kevyt mobiili-PWA-asennus.
