# Vaihe 4: Suunnitelma – Luottamus, automaatio ja laajennus

Tässä vaiheessa **Tarpeeseen**-alusta viedään yhden paikkakunnan pilotista luotettavaksi, itseään hoitavaksi ja monipaikkakuntaiseksi palveluksi. Tavoitteena on automatisoida järjestöjen hyväksyntä, vähentää vanhentuneita lahjoituslupauksia, avata palvelu uusille kunnille (Helsinki, Vantaa ja muut) sekä mahdollistaa kevyt mobiili-PWA-asennus.

---

## 1. Tietokantalaajennus (`supabase/migration_v4_trust_automation.sql`)

Laajennetaan nykyistä Supabase-skeemaa (`schema.sql`, `migration_v2_email.sql`, `migration_v3_posti.sql`) kolmella keskeisellä muutoksella:

### 1.1 Superadmin-rooli ja järjestöjen hyväksyntä
- **`superadmins`-taulu:**
  - `user_id uuid primary key references auth.users(id) on delete cascade`
  - `created_at timestamptz not null default now()`
- **Apufunktio `public.is_superadmin()`** (`SECURITY DEFINER`, `stable`): palauttaa `true`, jos `auth.uid()` löytyy `superadmins`-taulusta.
- **Järjestöhakemusten tilat (`organizations`):**
  - Lisätään kentät `status text not null default 'verified' check (status in ('pending', 'verified', 'rejected', 'suspended'))` ja `reviewed_at timestamptz`, `rejection_reason text`.
  - Pidetään olemassa oleva `verified boolean`-sarake synkronoituna (`status = 'verified'`), jotta nykyiset näkymät toimivat katkeamattomasti.
- **Julkisen näkyvyyden tiukennus (RLS):**
  - Etusivun ja kartan `organizations`- ja `needs`-`SELECT`-politiikat rajataan näyttämään vain hyväksytyt järjestöt (`verified = true`), paitsi järjestön omille jäsenille ja superadmineille.
  - Järjestöjen hyväksyntä, hylkäys ja keskeytys onnistuvat vain superadmin-oikeuksilla (`is_superadmin()`).
- **Uusi ilmoittautumisfunktio / taulu `organization_applications` (tai `status = 'pending'` -rivi):**
  - Tallentaa uuden järjestön hakemuksen (`name`, `y_tunnus`, `municipality`, `district`, `address`, `postal_code`, `lat`, `lng`, `opening_hours`, `contact_email`, `description`, `applicant_email`).
  - Kun superadmin hyväksyy hakemuksen (`approve_organization_application`), järjestö muuttuu `verified = true` -tilaan ja hakijan sähköpostiosoitteelle lähetetään kutsu/ilmoitus hallintanäkymään kirjautumisesta.

### 1.2 Automaattiset muistutukset ja lupausten vapautus (`pledges`)
- Lisätään `pledges`-tauluun seurantakentät:
  - `reminder_sent_at timestamptz`
  - `expires_at timestamptz` (esim. oletuksena `created_at + interval '7 days'`)
  - `auto_expired_at timestamptz`
- Lisätään järjestökohtaiset asetukset tai alustan oletusrajat:
  - Muistutus lähetetään, kun lupaus on tilassa `promised` ja luonnista on kulunut **5 päivää** (eikä `reminder_sent_at` ole asetettu).
  - Lupaus vapautetaan automaattisesti, kun luonnista on kulunut **10 päivää** ilman vastaanottokuittausta (`status = 'cancelled'`, `auto_expired_at = now()`).
- **Atominen SQL-funktio `expire_overdue_pledges(p_days integer default 10)` (`SECURITY DEFINER`):**
  1. Hakee erääntyneet `promised`-tilaiset lupaukset (`FOR UPDATE SKIP LOCKED`).
  2. Vaihtaa tilan `cancelled`-tilaan ja asettaa `auto_expired_at = now()`.
  3. Palauttaa varatun `posti_codes`-koodin takaisin `available`-tilaan.
  4. Vähentää `needs.quantity_promised`-laskuria atomisesti (`greatest(0, quantity_promised - quantity)`).
  5. Palauttaa listan vapautetuista lupauksista ilmoitussähköposteja varten.

### 1.3 Monipaikkakuntaisuus (`organizations`)
- `organizations.municipality` on jo olemassa oletuksella `'Espoo'`.
- Lisätään indeksi `organizations_municipality_idx` hakusuorituskykyä varten.
- Varmistetaan, että `Organization.municipality`-tyyppi tiedostossa `src/lib/types.ts` laajennetaan `"Espoo"`-literaalista tyyppiin `string` (esim. Espoo, Helsinki, Vantaa, Kauniainen ja muut kunnat).

---

## 2. Superadmin-näkymä (`/admin`) ja järjestön liittyminen (`/liity`)

### 2.1 Järjestöjen hakemuslomake (`/liity`)
- Selkeä julkinen lomake uusille järjestöille:
  - Järjestön nimi, **Y-tunnus** (perusmuototarkistus `1234567-8` ja linkki PRH:n yhdistysrekisteri-/YTJ-tarkistukseen valvojalle), paikkakunta, kaupunginosa, osoite, aukioloajat, kuvaus ja yhteyshenkilön sähköposti.
  - Tallennus API-reitin `POST /api/organizations/apply` kautta (validoi syötteet ja lähettää ilmoituksen alustan valvojalle).

### 2.2 Superadmin-hallintanäkymä (`/admin`)
- Suojattu näkymä, johon pääsee vain `superadmins`-tauluun lisätty kirjautunut käyttäjä (Magic Link).
- **Odottavat hakemukset:**
  - Korttilista uusista järjestöistä, mukana pikapainikkeet *"Avaa YTJ-haku"*, *"Hyväksy"* ja *"Hylkää (syy)"*.
- **Hyväksytyt järjestöt:**
  - Luettelo kaikista järjestöistä paikkakunnan mukaan, avoimien tarpeiden määrä ja mahdollisuus keskeyttää näkyvyys väärinkäytöstapauksessa.
- **Perustilastot:**
  - Aktiiviset järjestöt, avoimet tarpeet, toimitetut vs. perutut/vanhentuneet lupaukset, vapaat Posti-koodit kriittisesti vähissä olevilla järjestöillä.

---

## 3. Automaattiset muistutukset ja ajastettu ajo (Cron)

Luodaan palvelinpuolen API-reitti `GET/POST /api/cron/pledge-reminders`, joka suojataan `CRON_SECRET`-otsikolla (`Authorization: Bearer <CRON_SECRET>`):

1. **5 päivän muistutus (`promised`, `reminder_sent_at is null`):**
   - Lähettää lahjoittajalle ystävällisen Resend-muistutuksen:
     - Onko paketti jo postitettu (mukana alkuperäinen Posti-koodi tai toimitusosoite)?
     - Muistutus, että lupaus vapautuu automaattisesti 5 päivän päästä, jos sitä ei kuitata saapuneeksi.
     - Suora peruutuslinkki `/peruuta/<cancel_token>`, jos tilanne on muuttunut.
   - Merkitsee `reminder_sent_at = now()`.
2. **10 päivän automaattinen vapautus:**
   - Kutsuu `expire_overdue_pledges(10)`-funktiota.
   - Lähettää lyhyen ilmoituksen lahjoittajalle (lupaus vapautettiin ja Posti-koodi palautettiin kiertoon) sekä järjestölle (tarve on taas avoimena muille).
3. **Ajastus (0 €/kk):**
   - **Vercel Cron Jobs** (`vercel.json`) kerran päivässä, esim. klo 09:00 Suomen aikaa (`0 7 * * *` UTC).
   - **Kehitystila:** Jos `RESEND_API_KEY` puuttuu, viestit kirjataan `console.info`-lokiin aivan kuten `POST /api/pledges/notify` -reitissä.
   - **Hallintanäkymä (`/hallinta`):** Näyttää kunkin lupauksen kohdalla tilan *“Muistutus lähetetty”* ja jäljellä olevan ajan ennen automaattista vapautusta.

> **Tietosuoja (GDPR):** Samassa ajastetussa ajossa voidaan halutessa anonymisoida vanhojen (esim. > 90 pv) `delivered`- ja `cancelled`-lupausten `donor_name`- ja `donor_email`-kentät, jotta henkilötietoja ei säilytetä tarpeettomasti.

---

## 4. Uudet paikkakunnat (Espoo → PK-seutu ja muu Suomi)

### 4.1 Dynaaminen paikkakuntavalitsin
- Poistetaan kovakoodattu `"Espoo"`-rajoitus tiedostoista:
  - `src/lib/types.ts` (`municipality: string`)
  - `src/app/layout.tsx` (yleinen otsikko ja kuvaus, esim. *"Tarpeeseen – Paikallisten järjestöjen tarvelista"*)
  - `src/app/page.tsx` (paikkakuntasuodatin ennen kaupunginosasuodatinta)
- Lisätään paikkakuntavalinta (`Kaikki`, `Espoo`, `Helsinki`, `Vantaa`, ...) URL-parametrina (`?kunta=espoo`), jotta linkit ja kirjanmerkit eri kaupunkeihin toimivat suoraan ja ovat SEO-ystävällisiä.
- Kaupunginosa-suodatin mukautuu automaattisesti valitun paikkakunnan mukaan.

### 4.2 Karttanäkymä (`/kartta`)
- `EspooMap.tsx` keskitetään dynaamisesti valitun paikkakunnan järjestöjen koordinaatteihin (`fitBounds`), eikä pysyvästi Espoon keskipisteeseen.
- Jos käyttäjä valitsee tietyn paikkakunnan, kartta siirtyy sinne sulavasti.

### 4.3 Testi- ja käynnistysdata
- Laajennetaan `src/lib/mockData.ts` (kehitystilaa varten) sisältämään esimerkkijärjestön myös Helsingistä ja Vantaalta, jotta monipaikkakuntainen haku ja kartta voidaan testata paikallisesti.

---

## 5. Kevyt mobiili-PWA-asennus

Tehdään sovelluksesta asennettava puhelimen kotinäytölle ilman erillisiä sovelluskauppoja:

1. **Web App Manifest (`src/app/manifest.ts`):**
   - Next.js App Routerin natiivi manifest (`name`, `short_name: "Tarpeeseen"`, `start_url: "/"`, `display: "standalone"`, `theme_color`, `background_color: "#f8faf9"`, ikonit).
2. **Ikonit (`public/icons/`):**
   - `icon-192x192.png`, `icon-512x512.png` ja `apple-touch-icon.png`.
3. **Metatiedot (`src/app/layout.tsx`):**
   - `appleWebApp`-asetukset ja `viewport.themeColor`, jotta sovellus näyttää siistiltä myös iOS Safarissa ja Android Chromessa.
4. **Kevyt Service Worker (valinnainen):**
   - Yksinkertainen `public/sw.js` vain staattisten resurssien ja offline-ilmoitussivun välimuistitukseen (ei koskaan välimuistita yksityisiä `/hallinta`- tai `/api/`-vastauksia).

---

## 6. Toteutusjärjestys (suositus)

1. **4A – Tietokanta & monipaikkakuntaisuus:** `migration_v4_trust_automation.sql`, `types.ts` päivitys, paikkakuntasuodatin etusivulle ja dynaaminen kartan keskitys.
2. **4B – Luottamus (`/liity` ja `/admin`):** Järjestöjen hakemuslomake, API-reitti, superadmin-näkymä ja hyväksyntävirta.
3. **4C – Automaatio (`/api/cron/pledge-reminders`):** 5 pv muistutus, 10 pv vapautus, `vercel.json`-ajastus ja tietojen siivous / anonymisointi.
4. **4D – PWA-viimeistely:** `src/app/manifest.ts`, ikonit ja iOS/Android-metatiedot.

---

## 7. Mitä sinun tarvitsee tehdä (kun koodi on valmis)

1. Aja `supabase/migration_v4_trust_automation.sql` Supabasen SQL Editorissa.
2. Lisää oma Supabase Auth `user_id` -tunnisteesi `public.superadmins`-tauluun.
3. Lisää `CRON_SECRET`-ympäristömuuttuja `.env.local`-tiedostoon ja tuotantoon (Vercel / Cloudflare).
4. Tarkista `vercel.json`-tiedoston ajastusaika ja vahvista Resendissä lähettäjäosoite (`EMAIL_FROM`), jos et ole vielä tehnyt sitä.
5. Testaa savutesti: uuden järjestön hakemus → superadmin-hyväksyntä → lupaus → manuaalinen cron-kutsu muistutukselle ja vapautukselle → paikkakunnan vaihto kartalla ja listassa.
