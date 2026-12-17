# Vaihe 3: Suunnitelma – Posti-prosessin viimeistely ja Espoo-pilotti

Tässä vaiheessa korvaamme satunnaiset demo-Postikoodit **järjestön omalla Posti-koodipoolilla** (ilman kallista Posti API -integraatiota) ja valmistelemme sovelluksen ilmaiseen julkaisuun (**Vercel** / **Cloudflare Pages**) Espoon ensimmäistä pilottia varten.

---

## 1. Oikeat Posti-koodit: Järjestön koodipooli (`supabase/migration_v3_posti.sql`)

Tällä hetkellä järjestelmä generoi satunnaisen demo-koodin (`HP-XXXX-XXXX`). Oikeassa pilotissa järjestö voi syöttää hallintanäkymään omia Postin ennakkoon maksettuja Helposti- tai palautuskoodejaan:

1. **Uusi taulu `posti_codes`:**
   - `id`, `org_id`, `code` (uniikki per järjestö), `status` (`available` | `assigned`), `pledge_id`, `created_at`.
   - **RLS:** Vain järjestön jäsen näkee ja lisää oman järjestönsä koodeja.
2. **Päivitetty `create_pledge` -funktio (`SECURITY DEFINER`):**
   - Kun lahjoittaja valitsee **Postin kautta**, funktio hakee atomisesti (`FOR UPDATE SKIP LOCKED`) yhden `available`-koodin järjestön poolista ja merkitsee sen `assigned`-tilaan.
   - Jos pooli on tyhjä, voidaan joko näyttää vain *"Tuo itse toimipisteeseen"* tai antaa järjestön yleinen palautus-/sopimusohje (`posti_contract_id`).
3. **Koodin vapautus peruutuksessa:**
   - Kun lupaus perutaan (`cancel_pledge` tai `cancel_pledge_by_token`), siihen liitetty Posti-koodi palautuu automaattisesti `available`-tilaan.

---

## 2. Hallintanäkymän laajennus (`/hallinta`)

- **Posti-koodien hallinta -kortti:**
  - Tekstikenttä, johon järjestö voi liittää kerralla useamman koodin (yksi per rivi).
  - Näyttää vapaiden ja käytettyjen koodien määrän.
  - Varoitus, jos vapaita koodeja on jäljellä alle 3 kpl.
- **Tarvelistan älykäs toimitustapa:**
  - Jos järjestöllä ei ole vapaita Posti-koodeja eikä yleistä palautustunnusta, lahjoitusikkuna ohjaa ensisijaisesti toimipisteeseen vientiin (tai kertoo tilanteen selkeästi).

---

## 3. Julkaisu nettiin (0 €/kk) ja Espoo-pilotti

1. **Tuotantojulkaisu (Vercel tai Cloudflare Pages):**
   - Kytketään Git-repositorio ja lisätään ympäristömuuttujat (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`).
2. **Supabasen tuotantoasetukset:**
   - Asetetaan **Authentication → URL Configuration**: `Site URL` ja `Redirect URLs` (`https://<oma-osoite>/auth/callback`), jotta Magic Link toimii verkossa.
3. **Pilottitarkistus:**
   - Lisätään 2–3 oikean espoolaisen pilottijärjestön tiedot ja tehdään savutesti (tarpeen lisäys, lupaus Posti-koodilla, sähköposti ja peruutus).

---

Hyväksy suunnitelma, jos haluat että toteutan vaiheen 3 koodimuutokset ja julkaisuohjeen!
