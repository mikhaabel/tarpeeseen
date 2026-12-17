# Vaihe 1: Suunnitelma – Supabase-tietokanta ja järjestöjen kirjautuminen

Tässä vaiheessa siirrämme **Tarpeeseen**-sovelluksen selaimen paikallisesta testidatasta oikeaan **Supabase (PostgreSQL)** -pilvitietokantaan ja lisäämme järjestöille turvallisen kirjautumisen.

---

## 1. Tietokantarakenne ja tietoturva (`supabase/schema.sql`)

Luodaan neljä taulua ja niille tiukat **Row Level Security (RLS)** -säännöt:

| Taulu | Tarkoitus | Kuka saa lukea? | Kuka saa muokata? |
| :--- | :--- | :--- | :--- |
| `organizations` | Espoon järjestöjen tiedot ja sijainnit | Kaikki (julkinen) | Vain järjestön jäsen / ylläpitäjä |
| `org_members` | Yhdistää Supabase Auth -käyttäjän järjestöön | Vain oma jäsenyys | Vain ylläpitäjä |
| `needs` | Järjestöjen ilmoittamat tarpeet | Kaikki (julkinen) | Vain kyseisen järjestön kirjautunut jäsen |
| `pledges` | Lahjoittajien lupaukset ja Posti-koodit | Vain vastaanottava järjestö | Kuka tahansa voi luoda (`INSERT`), vain järjestö voi päivittää (`delivered`/`cancelled`) |

> [!IMPORTANT]
> **Tietosuoja:** Lahjoittajien nimet ja sähköpostiosoitteet (`pledges`) näkyvät tietoturvasääntöjen ansiosta **vain vastaanottavalle järjestölle**, eivät koskaan muille käyttäjille.

Lisäksi luodaan:
- **SQL-funktio / RPC (`create_pledge` ja `cancel_pledge`):** Päivittää `needs.quantity_promised` -laskurin atomisesti tietokannassa, jotta samanaikaiset lupaukset eivät mene ristiin.
- **Testidata (`supabase/seed.sql`):** Samat Espoon 5 järjestöä ja alkutarpeet valmiina yhdellä ajolla.

---

## 2. Sovelluksen muutokset

1. **Riippuvuudet:** Asennetaan `@supabase/supabase-js` ja `@supabase/ssr`.
2. **Supabase-asiakas (`src/lib/supabase/`):** Luodaan selain- ja palvelinpuolen yhteydet, jotka lukevat `.env.local`-tiedoston avaimet (`NEXT_PUBLIC_SUPABASE_URL` ja `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
3. **Tietovarasto (`src/lib/store.tsx`):**
   - Lukee järjestöt ja tarpeet Supabasesta.
   - Lähettää uudet lupaukset (`createPledge`) ja uudet tarpeet (`addNeed`) suoraan tietokantaan.
   - **Turvallinen siirtymä:** Jos Supabase-avaimia ei vielä ole asetettu `.env.local`-tiedostoon, sovellus toimii edelleen paikallisella testidatalla ilman virheitä.
4. **Järjestön hallintanäkymä (`/hallinta`):**
   - Lisätään **Magic Link -kirjautuminen** (sähköpostiosoite -> kirjautumislinkki sähköpostiin, ei salasanoja).
   - Kirjautunut käyttäjä näkee ja hallinnoi oman järjestönsä tarpeita ja saapuvia lupauksia.
   - Lisätään myös kevyt *"Kehittäjä / Demo-tila"* -ilmoitus, jos Supabase ei ole vielä kytketty.

---

## 3. Mitä sinun tarvitsee tehdä (kun koodi on valmis)

1. Luot ilmaisen projektin osoitteessa [supabase.com](https://supabase.com).
2. Kopioit **Project URL** ja **anon public key** projektin `.env.local`-tiedostoon.
3. Ajat `supabase/schema.sql` ja `supabase/seed.sql` Supabasen SQL Editorissa.

---

Hyväksy suunnitelma, niin aloitan koodin ja SQL-tiedostojen toteutuksen!
