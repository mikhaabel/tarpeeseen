# Vaihe 2: Suunnitelma – Sähköposti-ilmoitukset ja peruutuslinkki

Tässä vaiheessa lisäämme **Tarpeeseen**-sovellukseen automaattiset sähköposti-ilmoitukset (ilmaisella **Resend**-palvelulla, max 3 000 viestiä/kk) sekä lahjoittajalle turvallisen peruutuslinkin.

---

## 1. Tietokantalaajennus (`supabase/migration_v2_email.sql`)

Lisätään `pledges`-tauluun satunnainen peruutustunniste (`cancel_token`), jotta lahjoittaja voi perua lupauksensa ilman tiliä tai kirjautumista:

- **`pledges.cancel_token`** (`uuid not null default gen_random_uuid()`, uniikki indeksi)
- **SQL-funktio `cancel_pledge_by_token(p_token uuid)` (`SECURITY DEFINER`):**
  1. Etsii lupauksen `cancel_token`-tunnisteella.
  2. Jos tila on `promised`, vaihtaa sen tilaan `cancelled` ja vähentää `needs.quantity_promised`-laskuria atomisesti.
  3. Palauttaa vahvistustiedot (tai tiedon, jos lupaus oli jo peruttu / vastaanotettu).

> **Tietoturva:** Koska `cancel_token` on satunnainen UUID-tunniste, vain sähköpostin saanut lahjoittaja pystyy perumaan oman lupauksensa.

---

## 2. Sähköpostien lähetys (Resend + Next.js API)

Asennetaan `resend`-paketti ja luodaan palvelinpuolen API-reitti `POST /api/pledges/notify`:

1. **Vahvistussähköposti lahjoittajalle:**
   - **Posti-toimitus:** Sisältää kopioitavan **Helposti-koodin** (esim. `HP-4829-1938`), pakkausohjeet ja tiedon siitä, että järjestö maksaa kulut.
   - **Vienti toimipisteeseen:** Sisältää järjestön osoitteen ja vastaanottoajat.
   - **Peruutuslinkki:** Henkilökohtainen linkki `/peruuta/<cancel_token>`.
2. **Ilmoitussähköposti järjestölle (`organization.contact_email`):**
   - Kertoo heti, kuka on luvannut toimittaa mitäkin, kuinka monta kappaletta, ja millä toimitustavalla.

**Turvallinen kehitystila:** Jos `RESEND_API_KEY` puuttuu `.env.local`-tiedostosta, sovellus ei kaadu – viestin sisältö ja peruutuslinkki tulostetaan palvelimen lokiin (`console.info`) testausta varten.

---

## 3. Lahjoittajan peruutussivu (`/peruuta/[token]`)

Luodaan selkeä suomenkielinen sivu:
- Näyttää vahvistusnapin *"Peruuta lahjoituslupaus"* (estää vahinkoperuutukset esim. sähköpostiohjelman linkintarkistimilta).
- Kutsuu palvelinreittiä `POST /api/pledges/cancel`, joka ajaa `cancel_pledge_by_token`-funktion ja vapauttaa tarpeen heti takaisin etusivulle.

---

## 4. Mitä sinun tarvitsee tehdä (kun koodi on valmis)

1. Aja `supabase/migration_v2_email.sql` Supabasen SQL Editorissa.
2. Luo ilmainen tili osoitteessa [resend.com](https://resend.com) ja lisää `RESEND_API_KEY` tiedostoon `.env.local`.
