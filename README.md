# Företagare i Sverige – foretagareisverige.se

Register och mötesplats för etablerade företag. Systersajt till Nyföretagare.
Astro 7 (statisk), Supabase (konton + databas), Netlify (hosting + 2 funktioner).

## Förlansering (nu)
`src/config.ts` → `lanserad: false` (standard). Startsidan visar då:
- vad företagare behöver (sex områden),
- **intresseanmälan** till mejlutskick (e-post, namn, företag, intressen, samtycke),
- **idélådan** där besökare kan lämna förslag.

Menyn visar inte registret/inloggning. Allt som kommer in syns i `/admin/` under flikarna
**Intresse** (med CSV-export till ert mejlverktyg) och **Idéer**. Admin loggar in via `/logga-in/`.
När ni öppnar: sätt `lanserad: true` och pusha.

Har ni redan kört schemat? Kör bara avsnittet "Förlansering" längst ner i `supabase/schema.sql`.

## Funktioner (v1)
- **Bli medlem**: konto + företagsuppgifter i ett steg. Företaget hamnar som *Granskas*.
- **Mitt konto**: ändra företaget, se status, logga ut, radera konto (GDPR).
- **Företagsregistret**: sök + filter på bransch och län, en statisk profilsida per företag (SEO, JSON-LD).
- **Admin** (`/admin/`): Väntar / Godkända / Avslagna, godkänn, avslå, radera, sök, länk till Allabolag.
- **Org.nr-skydd**: en enskild firmas org.nr är ett personnummer. Det kan inte läsas via API:t
  (kolumnrättigheter) och visas bara publikt för juridiska personer (`orgnr_publik`).
- Medlemmar kan inte godkänna sig själva, ändra org.nr eller röra andras företag (RLS + trigger, testat).
- En avslagen profil som rättas går automatiskt tillbaka till *Granskas*.

## Sätta upp (ca 30 min)

1. **Supabase**: nytt projekt, region **EU (Stockholm/Frankfurt)**.
   - SQL Editor → kör `supabase/schema.sql`.
   - Authentication → URL Configuration: Site URL `https://foretagareisverige.se`,
     Redirect URLs: `https://foretagareisverige.se/**`.
   - Authentication → Email: rekommenderas egen SMTP (t.ex. Resend) så att bekräftelsemejlen kommer fram.
2. **GitHub**: lägg koden i ett eget repo.
3. **Netlify**: importera repot. Environment variables:
   - `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` (Supabase → Settings → API)
   - `SUPABASE_SERVICE_ROLE_KEY` (hemlig, bara i Netlify)
   - `NETLIFY_BUILD_HOOK`: Site configuration → Build & deploy → Build hooks → Add (”Publicera”), klistra in URL:en.
4. **Domän**: koppla foretagareisverige.se i Netlify (Domain management).
5. **Admin**: registrera dig på sajten, kör sedan i SQL Editor:
   `update public.profiles set roll = 'admin' where email = 'din@epost.se';`

## Så fungerar publiceringen
Register och profiler är statiska sidor som byggs från databasen. När admin godkänner, avslår eller raderar
startas en ny build automatiskt (1–2 min). Knappen **Publicera ändringar** i admin gör samma sak manuellt.
När en publicerad medlem sparar ändringar startas också en build (max en per minut).

## Lokalt
```
cp .env.example .env   # fyll i PUBLIC_-värdena
npm install
npm run dev
```

## Ändra texter
- Namn, bolag, kontakt: `src/config.ts`
- Län, branscher, anställda: `src/lib/data.ts` (branscher måste matcha befintliga rader om du byter namn)
- Startsida: `src/pages/index.astro`

## Nästa steg (inte med i v1)
Logotyp per företag (Supabase Storage), regionsidor per län, artiklar/CMS, ej bekräftade konton i admin.
