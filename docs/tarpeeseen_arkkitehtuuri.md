# Tarpeeseen – Web-sovelluksen IT-arkkitehtuuri (MVP)

**Tarpeeseen** on paikallinen hyväntekeväisyysalusta, jossa järjestöt ilmoittavat ajankohtaisista tavaratarpeistaan ja lähialueen asukkaat voivat luvata toimittaa niitä. Arkkitehtuuri on suunniteltu niin, että palvelu on nopea julkaista yhdellä paikkakunnalla, edullinen ylläpitää ja helppo laajentaa myöhemmin valtakunnalliseksi.

---

## 1. Järjestelmäarkkitehtuuri (Ylätaso)

```mermaid
flowchart TD
    subgraph Asiakas["Käyttäjät (Selain / Mobiili-web)"]
        Donor["Lahjoittaja (Selaa ja lupaa)"]
        Org["Järjestön ylläpitäjä (Hallitsee tarpeita)"]
        Admin["Alustan valvoja (Hyväksyy järjestöt)"]
    end

    subgraph Frontend["Frontend & BFF (Vercel / Next.js)"]
        UI["Next.js App Router + Tailwind CSS"]
        API["Server Actions & API Routes"]
        Map["Kartta & Osoitehaku (Leaflet + OpenStreetMap)"]
    end

    subgraph Backend["Taustapalvelut (Supabase)"]
        Auth["Supabase Auth (Magic Link / Sähköposti)"]
        DB[("PostgreSQL + PostGIS (Sijaintihaut)")]
        Storage["Supabase Storage (Kuvat)"]
    end

    subgraph Ulkoiset["Ulkoiset palvelut"]
        Email["Sähköposti-ilmoitukset (Resend)"]
        Geo["Geokoodaus (Digitransit / Nominatim)"]
    end

    Donor --> UI
    Org --> UI
    Admin --> UI

    UI --> Map
    UI --> API
    API --> Auth
    API --> DB
    API --> Storage
    API --> Email
    Map --> Geo
```

---

## 2. Tietomalli (Tietokanta)

```mermaid
erDiagram
    ORGANIZATION ||--o{ NEED_ITEM : "julkaisee"
    ORGANIZATION ||--o{ USER : "sisältää ylläpitäjiä"
    NEED_ITEM ||--o{ PLEDGE : "saa lupauksia"
    USER ||--o{ PLEDGE : "tekee (valinnainen tili)"

    ORGANIZATION {
        uuid id PK
        string name "Järjestön nimi"
        string y_tunnus "Y-tunnus / Rekisterinumero"
        string municipality "Paikkakunta"
        string address "Toimitusosoite"
        point location "PostGIS-koordinaatit"
        boolean is_verified "Valvojan hyväksymä"
        string contact_email
    }

    USER {
        uuid id PK
        uuid org_id FK "Null jos lahjoittaja"
        string email
        string name
        string role "donor | org_admin | superadmin"
    }

    NEED_ITEM {
        uuid id PK
        uuid org_id FK
        string title "Esim. Lastenrattaat"
        string description "Tarkempi kuvaus ja kunto"
        string category "Vaatteet, Lastentarvikkeet, Ruoka..."
        int quantity_needed "Tarvittava määrä"
        int quantity_promised "Luvattu määrä"
        string urgency "normal | urgent"
        string status "open | fulfilled | closed"
        timestamp created_at
    }

    PLEDGE {
        uuid id PK
        uuid need_id FK
        uuid donor_id FK "Valinnainen"
        string donor_name
        string donor_email
        int quantity "Luvattu kappalemäärä"
        string delivery_note "Arvioitu toimitusaika/tapa"
        string status "promised | delivered | cancelled"
        timestamp created_at
    }
```

---

## 3. Pääkäyttötapaus: Lahjoituslupauksen tekeminen

Lahjoittajan kynnys on pidetty mahdollisimman matalana: selaaminen ja lupaaminen onnistuvat ilman raskasta rekisteröitymistä (sähköpostivarmennus riittää).

```mermaid
sequenceDiagram
    actor L as Lahjoittaja
    participant W as Next.js Web
    participant DB as PostgreSQL (Supabase)
    participant E as Sähköpostipalvelu (Resend)
    actor J as Järjestö

    L->>W: Valitsee paikkakunnan ja selaa tarvelistaa
    W->>DB: Hakee avoimet tarpeet (status = open)
    DB-->>W: Palauttaa tarvelistan
    L->>W: Klikkaa "Lupaan toimittaa" ja syöttää tiedot
    W->>DB: Tallentaa Pledge-rivin & päivittää quantity_promised
    DB-->>W: Vahvistaa tallennuksen
    W->>E: Lähettää vahvistuksen lahjoittajalle (sis. peruutuslinkki)
    W->>E: Lähettää ilmoituksen järjestölle uudesta lupauksesta
    E-->>L: Vahvistusviesti ja toimitusohjeet
    E-->>J: Ilmoitus: "Tarpeeseen X on luvattu toimitus"
```

---

## 4. Suositeltu teknologiavalinta (MVP)

| Kerros | Teknologia | Miksi tämä valinta? |
| :--- | :--- | :--- |
| **Frontend & API** | **Next.js (TypeScript) + Tailwind CSS** | Nopea kehittää, hyvä hakukonenäkyvyys (SEO) tarvelistoille ja responsiivinen mobiiliselaimessa. |
| **Tietokanta & Auth** | **Supabase (PostgreSQL + PostGIS)** | Ilmainen aloitustaso, sisäänrakennettu paikkakunta-/etäisyyshaku (`PostGIS`) ja tietoturvasäännöt (RLS). |
| **Kartat & Osoitteet** | **Leaflet + OpenStreetMap / Digitransit** | Täysin ilmainen ilman luottokorttirajoja, erinomainen Suomen osoitetietoihin. |
| **Sähköpostit** | **Resend** | Helppo API toimitusvahvistuksiin ja muistutuksiin. |
| **Julkaisu (Hosting)** | **Vercel** | Automaattinen julkaisu suoraan Git-repositoriosta, skaalautuu nollasta ylöspäin. |

---

## 5. Tietoturva, luottamus ja laajennettavuus

> [!IMPORTANT]
> **Järjestöjen varmennus:** Vain alustan valvojan hyväksymät järjestöt (tarkistus Y-tunnuksen tai yhdistysrekisterin kautta) voivat julkaista tarpeita. Tämä estää väärinkäytökset ja rakentaa luottamusta.

- **Tietosuoja (GDPR):** Lahjoittajan yhteystiedot näkyvät vain vastaanottavalle järjestölle, eivät julkisesti muille käyttäjille. Lupauksen tiedot voidaan anonymisoida automaattisesti toimituksen jälkeen.
- **Kaksisuuntainen tilanhallinta:** Jos lahjoittaja ei pääsekään toimittamaan tavaraa, hän voi perua lupauksen sähköpostilinkistä, jolloin tarve vapautuu heti muille. Järjestö kuittaa tavaran vastaanotetuksi yhdellä napilla.
- **Skaalautuminen:** Vaikka palvelu aloitetaan yhdellä paikkakunnalla, tietokantamalli (`municipality` + `PostGIS`) tukee suoraan useita kaupunkeja ja etäisyyspohjaista suodatusta ilman arkkitehtuurimuutoksia.
