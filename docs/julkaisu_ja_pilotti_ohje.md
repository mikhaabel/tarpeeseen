# Tarpeeseen – Julkaisu ja Espoo-pilotointi (0 €/kk)

Tämä ohje kuvaa, miten julkaiset **Tarpeeseen**-sovelluksen nettiin ilmaiseksi ja otat sen käyttöön ensimmäisille espoolaisille pilottijärjestöille.

---

## 1. Tietokantamigraatiot (Supabase SQL Editor)

Varmista, että kaikki kolme SQL-tiedostoa on ajettu järjestyksessä:
1. `supabase/schema.sql` (perustaulut ja RLS)
2. `supabase/migration_v2_email.sql` (peruutuslinkin `cancel_token`)
3. `supabase/migration_v3_posti.sql` (järjestöjen `posti_codes`-koodipooli)

*(Testausta varten voit ajaa myös `supabase/seed.sql`.)*

---

## 2. Julkaisu Verceliin (0 €/kk)

1. Vie projekti omaan **GitHub**-repositorioon.
2. Kirjaudu osoitteeseen [vercel.com](https://vercel.com) ja valitse **Add New Project** → valitse `tarpeeseen`-repositorio.
3. Lisää **Environment Variables** -kohtaan samat muuttujat kuin `.env.local`-tiedostossa:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `RESEND_API_KEY`
   - `EMAIL_FROM` (esim. `Tarpeeseen <onboarding@resend.dev>` tai oma vahvistettu domain)
4. Paina **Deploy**. Saat osoitteen muotoa `https://tarpeeseen.vercel.app`.

---

## 3. Supabasen URL-asetukset tuotantoon

Jotta järjestöjen **Magic Link -kirjautuminen** ohjaa oikeaan tuotanto-osoitteeseen:
1. Avaa Supabasessa **Authentication → URL Configuration**.
2. Aseta **Site URL** -kenttään julkaistu osoite (esim. `https://tarpeeseen.vercel.app`).
3. Lisää **Redirect URLs** -listaan:
   - `https://tarpeeseen.vercel.app/auth/callback`
   - `http://localhost:3000/auth/callback` *(paikallista kehitystä varten)*

---

## 4. Espoon pilottijärjestöjen lisääminen

1. Lisää oikeiden pilottijärjestöjen tiedot `organizations`-tauluun (`verified = true`).
2. Pyydä järjestön yhteyshenkilöä kirjautumaan kerran `/hallinta`-sivulla Magic Linkillä.
3. Yhdistä käyttäjä järjestöön Supabasen SQL Editorissa:
   ```sql
   insert into public.org_members (user_id, org_id, role)
   values ('<KÄYTTÄJÄN_UUID>', '<JÄRJESTÖN_ID>', 'admin');
   ```
4. Järjestö voi nyt syöttää hallintanäkymässä omat **Postin Helposti-koodinsa** ja julkaista ensimmäiset tarpeet!
