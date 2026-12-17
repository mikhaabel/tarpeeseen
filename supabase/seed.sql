-- Espoon pilotti – testidata

insert into public.organizations (
  id, name, y_tunnus, district, address, postal_code, municipality,
  lat, lng, opening_hours, contact_email, description, posti_contract_id, verified
) values
  (
    'org-leppavaara',
    'Leppävaaran Perhe- ja Nuorisotuki ry',
    '2841920-4',
    'Leppävaara',
    'Läkkisepänkuja 2',
    '02650',
    'Espoo',
    60.2192, 24.8135,
    'Ma–Pe 9:00–17:00, La 10:00–14:00',
    'lahjoitukset@leppavaarantuki.fi',
    'Autamme espoolaisia lapsiperheitä ja nuoria arjen kriisitilanteissa tarjoamalla vaatteita, lastentarvikkeita ja tukea.',
    'POSTI-ESPOO-104',
    true
  ),
  (
    'org-tapiola',
    'Tapiolan Lähimmäisapu ry',
    '1948271-2',
    'Tapiola',
    'Tapionaukio 4',
    '02100',
    'Espoo',
    60.1756, 24.8058,
    'Ti–Pe 10:00–16:00',
    'apu@tapiolanlahimmaisapu.fi',
    'Ikäihmisten ja vähävaraisten espoolaisten arjen tuki. Otamme vastaan ehjiä, puhtaita talvivaatteita ja kodin perustarvikkeita.',
    'POSTI-ESPOO-209',
    true
  ),
  (
    'org-matinkyla',
    'Matinkylän Asukastupa & Diakonia',
    '3104829-8',
    'Matinkylä',
    'Piispanportti 10',
    '02200',
    'Espoo',
    60.1605, 24.7385,
    'Ma–To 8:30–16:00, Pe 8:30–14:00',
    'yhteys@matinkylantupa.fi',
    'Kohtaamispaikka ja ruoka- sekä hygieniatarvikkeiden jakelupiste Etelä-Espoon asukkaille.',
    'POSTI-ESPOO-315',
    true
  ),
  (
    'org-espoonkeskus',
    'Espoon keskuksen Turvaverkko ry',
    '2491038-1',
    'Espoon keskus',
    'Kamreerintie 5',
    '02770',
    'Espoo',
    60.2055, 24.6565,
    'Ma–Pe 9:00–18:00',
    'info@espoonturvaverkko.fi',
    'Nopeaa hätäapua asunnottomille ja kriisitilanteessa oleville nuorille aikuisille sekä perheille.',
    'POSTI-ESPOO-412',
    true
  ),
  (
    'org-espoonlahti',
    'Espoonlahden Hyvä Arki ry',
    '2983741-5',
    'Espoonlahti',
    'Merikansantie 4',
    '02320',
    'Espoo',
    60.1495, 24.6512,
    'Ma, Ke, Pe 10:00–16:00',
    'lahjoitukset@hyvaarki.fi',
    'Paikallinen vapaaehtoisjärjestö, joka välittää lasten harrastus- ja talvivarusteita eteenpäin.',
    'POSTI-ESPOO-508',
    true
  )
on conflict (id) do nothing;

insert into public.needs (
  id, org_id, title, description, category, quantity_needed, quantity_promised, urgency
) values
  (
    'need-1', 'org-leppavaara',
    'Lasten talvihaalarit (koot 98–128 cm)',
    'Pakkaset kiristyvät ja useammalta perheeltä puuttuu lämmin, vedenpitävä toppahaalari päiväkoti-ikäisille. Ehjä ja puhdas käytetty käy mainiosti.',
    'Vaatteet', 6, 2, 'urgent'
  ),
  (
    'need-2', 'org-leppavaara',
    'Yhdistelmävaunut tai tukevat lastenrattaat',
    'Etsimme yksinhuoltajaperheelle toimivia, lumessa kulkevia rattaita. Jarrujen ja turvavöiden tulee olla kunnossa.',
    'Lastentarvikkeet', 2, 0, 'urgent'
  ),
  (
    'need-3', 'org-matinkyla',
    'Vaipat (koot 4 ja 5) sekä kosteuspyyhkeet',
    'Avaamattomia pakkauksia vauvaperheille. Helppo lähettää Postin pakettiautomaatilla suoraan järjestön piikkiin.',
    'Hygienia', 15, 5, 'urgent'
  ),
  (
    'need-4', 'org-espoonkeskus',
    'Miesten ja naisten lämpimät talvikengät (koot 38–44)',
    'Kriisimajoituksen asiakkaille tarvitaan vedenpitäviä ja lämpimiä talvikenkiä. Pohjalliset mielellään ehjät.',
    'Vaatteet', 10, 3, 'urgent'
  ),
  (
    'need-5', 'org-tapiola',
    'Pussilakanasetit ja lämpimät peitot',
    'Puhtaita, ehjiä normaalikokoisia (150x210 cm) peittoja ja vuodevaatteita yksinasuville senioreille.',
    'Kodin tarvikkeet', 8, 2, 'normal'
  ),
  (
    'need-6', 'org-matinkyla',
    'Säilyke- ja kuivaruokapaketit (kahvi, puurohiutaleet, pasta)',
    'Avaamattomia, päiväykseltään voimassa olevia kuivaruokia viikoittaiseen ruoka-apujakeluun.',
    'Ruoka', 20, 8, 'normal'
  ),
  (
    'need-7', 'org-espoonlahti',
    'Lasten luistimet ja kypärät (koot 28–35)',
    'Koulujen liikuntatunteja ja talvilomia varten. Pienet käytön jäljet eivät haittaa.',
    'Lastentarvikkeet', 8, 1, 'normal'
  ),
  (
    'need-8', 'org-espoonkeskus',
    'Villasukat ja lämpimät käsineet',
    'Uusia tai hyväkuntoisia villasukkia sekä toppahanskoja aikuisille.',
    'Vaatteet', 25, 10, 'normal'
  )
on conflict (id) do nothing;
