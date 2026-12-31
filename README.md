# Vulpen Design Portfolio

React-frontend met een ASP.NET Core Web API (.NET 10) die projecten en blogposts in SQL Server opslaat.
Bezoekers lezen zonder account; een Editor of Admin beheert de inhoud via formulieren op de site. Accounts en
rollen via ASP.NET Core Identity, tests met xUnit.

Tests en coverage: [TESTEN.md](TESTEN.md)

## Projectstructuur

```
PortfolioApi/          Web API (controllers → services → EF Core)
PortfolioApi.Tests/    xUnit: Integration/ (via HTTP) en Support/
client/                React-frontend (Vite)
  src/api/             Alle aanroepen naar de API
  src/auth/            Wie is aangemeld, en met welke rol
  src/components/      Herbruikbare onderdelen
  src/hooks/           Laden van gegevens, versturen van formulieren
  src/pages/           Een component per pagina
  src/quiz/            De kaarten en onderdelen van de Geography Quiz
scripts/               assign-role.sql: rol toekennen
compose.yaml           Start frontend, API en database samen in containers
PortfolioApi.slnx      Solution met API en testproject
```

## Hoe alles samenwerkt

```mermaid
flowchart LR
    B["Browser<br>React-app"] -->|"/api/..."| V["Vite, poort 5173<br>proxy"]
    V --> A["ASP.NET Core API<br>poort 5080"]
    A -->|"EF Core"| D[("SQL Server<br>PortfolioDb")]
```

- **React** (`client/src`) haalt alle gegevens uit de API. Alleen de bestanden in `client/src/api` roepen `fetch`
  aan, met relatieve adressen zoals `/api/projects`.
- **Vite** stuurt elk verzoek dat met `/api` begint door naar de API (`client/vite.config.js`). Voor de browser
  komt alles van `http://localhost:5173`. Daarom is er geen CORS nodig en gaat de cookie vanzelf mee.
- **De API** leest bij elk verzoek de cookie om te weten wie het is, controleert bij schrijfacties de rol en
  valideert de invoer. Daarna leest of schrijft een service via EF Core in SQL Server.
- **Na een verversing** vraagt React met `GET /api/auth/me` wie er is aangemeld en welke rol die heeft. In de
  browseropslag staan alleen de instellingen van de toegankelijkheidsbalk.

React verbergt de beheerknoppen voor wie ze niet mag gebruiken. Dat is voor de duidelijkheid: de API
controleert zelf en geeft 401 of 403.

## Starten met Docker

Nodig: alleen [Docker Desktop](https://www.docker.com/products/docker-desktop/).

1. Kopieer `.env.example` naar `.env` en vul bij `MSSQL_SA_PASSWORD` zelf een wachtwoord in: minimaal 8 tekens,
   met hoofdletters, kleine letters en een cijfer. `.env` komt niet in Git.
2. Start alles vanuit de hoofdmap:

   ```bash
   docker compose up -d --build
   ```

3. Open http://localhost:8080. De eerste keer downloadt Docker een paar GB.

```mermaid
flowchart LR
    B["Browser"] -->|"localhost:8080"| W["web<br>Nginx met de gebouwde React-app"]
    W -->|"/api/..."| A["api<br>ASP.NET Core"]
    A -->|"EF Core"| D[("db<br>SQL Server")]
    D --- V[/"volume portfolio-data"/]
```

| Onderdeel | Image | Bijzonderheden |
|---|---|---|
| `web` | `client/Dockerfile` | Bouwt React met Node; de uiteindelijke image bevat alleen Nginx en de gebouwde bestanden. Als enige bereikbaar vanaf de computer |
| `api` | `PortfolioApi/Dockerfile` | Bouwt met de .NET SDK, draait op alleen de runtime. Voert bij het starten de migraties uit |
| `db` | SQL Server 2025 van Microsoft | Bewaart de gegevens in het volume `portfolio-data` |

Een geregistreerd account een rol geven (daarna opnieuw inloggen):

```bash
docker compose exec db /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -W -d PortfolioDb -i /scripts/assign-role.sql -v Email="editor@example.test" Role="Editor"
```

De containers vervangen en controleren dat een zelf toegevoegd project er nog is:

```bash
docker compose up -d --force-recreate
```

`docker compose down` verwijdert de containers en bewaart de gegevens. Met `-v` erbij gaat ook het volume weg. Het
wachtwoord wordt vastgelegd als het volume wordt gemaakt; later wijzigen in `.env` werkt dan niet meer.

## Lokaal starten zonder Docker

Nodig: .NET 10 SDK (10.0.16 of nieuwer), Node.js en SQL Server Express of LocalDB.

### 1. SQL Server

Controleer of de server draait en of je kunt inloggen met je Windows-account:

```bash
sqlcmd -S .\SQLEXPRESS -E -C -Q "SELECT @@VERSION"
```

De connectionstring staat in `PortfolioApi/appsettings.json` en gebruikt `.\SQLEXPRESS` met
Windows-authenticatie. Andere server? Zet je eigen connectionstring in de user-secrets, zodat er geen wachtwoord
in de repository komt:

```bash
cd PortfolioApi
dotnet user-secrets set "ConnectionStrings:PortfolioDb" "Server=(localdb)\MSSQLLocalDB;Database=PortfolioDb;Trusted_Connection=True"
```

De database hoef je niet zelf te maken, dat doet de API bij het starten.

### 2. API

```bash
cd PortfolioApi
dotnet run
```

De API draait op http://localhost:5080, met Swagger op http://localhost:5080/swagger. Bij het starten voert ze de
EF Core-migraties uit. Die maken de database `PortfolioDb` met de tabellen voor projecten, blogposts en Identity,
de rollen Gast, Editor en Admin, en de eerste projecten en blogposts. Handmatig kan ook:

```bash
dotnet tool install --global dotnet-ef --version 10.0.16
cd PortfolioApi
dotnet ef database update
```

### 3. React

In een tweede terminal, terwijl de API draait:

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173. Draait de API op een andere poort, zet dan in `client/.env.local`:

```
VITE_API_TARGET=http://localhost:5099
```

Stap 2 en 3 kunnen ook in één keer, in één terminal (Windows, na een eerste `npm install` in `client`). In de map
van de repository:

```powershell
npm run dev
```

Dat start `scripts/start.ps1` (dat kan ook rechtstreeks: `.\scripts\start.ps1`). Het script stopt eerst wat er nog draait op poort 5080 en 5173, en start dan de API en React. Elke regel begint met
`[api]` of `[web]`. Ctrl+C stopt allebei.

### 4. Testrollen

1. Registreer op http://localhost:5173/register drie accounts, bijvoorbeeld `gast@example.test`,
   `editor@example.test` en `admin@example.test`. Een wachtwoord heeft minimaal 6 tekens, met een hoofdletter,
   kleine letter, cijfer en speciaal teken. Elk nieuw account is Gast.
2. Geef vanuit de hoofdmap twee accounts hun rol:

   ```bash
   sqlcmd -S .\SQLEXPRESS -E -C -b -W -d PortfolioDb -i scripts/assign-role.sql -v Email="editor@example.test" Role="Editor"
   sqlcmd -S .\SQLEXPRESS -E -C -b -W -d PortfolioDb -i scripts/assign-role.sql -v Email="admin@example.test" Role="Admin"
   ```

3. Log opnieuw in. Een rolwijziging vernieuwt de SecurityStamp en de API controleert die bij elk verzoek, dus de
   oude cookie geeft 401.

| Rol | Hoe | Mag |
|---|---|---|
| Gast | Elke nieuwe registratie | Lezen |
| Editor | Script, of een Admin via `POST /api/admin/users/{id}/editor` | Projecten en blogposts toevoegen, wijzigen, verwijderen |
| Admin | Script | Hetzelfde als Editor, plus gebruikersbeheer |

Na 3 foute wachtwoorden is een account 5 minuten geblokkeerd. Er staan geen wachtwoorden of sleutels in de
repository.

### Werkt het niet?

| Wat je ziet | Oorzaak |
|---|---|
| De site laadt, maar toont een foutmelding in plaats van projecten | De API draait niet, of op een andere poort |
| De API stopt bij het starten met een SQL-fout | SQL Server draait niet, of de connectionstring klopt niet |
| 401 nadat je een rol hebt toegekend | Log opnieuw in |

### Optionele instellingen

Zonder deze instellingen werkt de rest van de site gewoon.

**GitHub-activiteit op de homepagina:** een token zonder rechten (GitHub → Settings → Developer settings → Tokens
(classic), geen scopes aanvinken).

**Contactformulier:** de API mailt berichten door via [Resend](https://resend.com). Nodig: een API-sleutel met
alleen "Sending access" en het adres van het Resend-account.

```bash
cd PortfolioApi
dotnet user-secrets set "GitHub:Token" "<token>"
dotnet user-secrets set "Resend:ApiKey" "<sleutel>"
dotnet user-secrets set "Contact:ToEmail" "<e-mailadres>"
```

**Activiteiten uploaden:** zonder privacyzone weigert de API elke upload. Het middelpunt is een punt een paar
honderd meter naast je huis, niet je huis zelf. De straal is minstens 300 meter.

```bash
dotnet user-secrets set "PrivacyZone:CentreLatitude" "<breedtegraad>"
dotnet user-secrets set "PrivacyZone:CentreLongitude" "<lengtegraad>"
dotnet user-secrets set "PrivacyZone:RadiusMetres" "500"
```

**Oude activiteiten importeren:** het script haalt de activiteiten uit een Garmin-export ("Export Your Data") en
schrijft `corrections.csv` met de echte afstanden van loopbandrondes die met gps aan zijn opgenomen. Kies een map
buiten de repository. Upload daarna de bestanden op `/activities/upload` en `corrections.csv` op
`/activities/corrections`.

```bash
dotnet run -c Release scripts/garmin-export.cs -- "<export>.zip" "<map>"
```

## Cookie en CSRF

De API herkent een gebruiker aan de cookie `PortfolioAuth`. De browser stuurt die vanzelf mee, ook als een andere
site een verzoek naar de API laat doen (CSRF). Daarom vraagt elke schrijfactie ook om een token:

1. React haalt vóór elke POST, PUT en DELETE een token op met `GET /api/security/csrf`. De API zet daarbij de
   cookie `PortfolioCsrf` (`client/src/api/client.js`).
2. React stuurt het token mee in de header `X-CSRF-TOKEN`.
3. Een filter in de API vergelijkt de header met de cookie en met de aangemelde gebruiker. Klopt er iets niet, dan
   volgt 400 (`Program.cs`).

Een andere site kan het token niet lezen. De controle op aanmelding en rol blijft daarnaast gewoon gelden.

| Instelling | Waarde | Waarom |
|---|---|---|
| `HttpOnly` | Aan | JavaScript kan de cookies niet lezen |
| `Secure` | Altijd (`PortfolioCsrf` lokaal alleen bij HTTPS) | De cookies gaan online alleen over HTTPS |
| `SameSite` | `Lax`, bij `PortfolioCsrf` `Strict` | Extra bescherming tegen verzoeken vanaf een andere site |
| CORS | Uit | React en de API staan voor de browser op hetzelfde adres |

De sleutels waarmee de API de cookies versleutelt, staan in de database. Na het vervangen van de API blijven
gebruikers daardoor aangemeld.

## Routes

| Route | Toegang |
|---|---|
| `GET /api/projects`, `GET /api/projects/{id}` | Iedereen |
| `POST`, `PUT`, `DELETE /api/projects` | Editor, Admin |
| `GET /api/blogposts`, `GET /api/blogposts/{id}` | Iedereen |
| `POST`, `PUT`, `DELETE /api/blogposts` | Editor, Admin |
| `POST /api/auth/register`, `/login`, `/logout` | Iedereen |
| `GET /api/auth/me` | Aangemeld |
| `GET /api/security/csrf` | Iedereen |
| `GET /api/admin/users`, `POST /api/admin/users/{id}/editor` | Admin |
| `GET /api/github/activity` | Iedereen |
| `POST /api/contact` | Iedereen, samen maximaal 10 berichten per uur |
| `POST /api/quiz/{kaart}/scores` | Iedereen, samen maximaal 60 uitslagen per uur |
| `GET /api/quiz/{kaart}/leaderboard` | Iedereen |
| `DELETE /api/quiz/{kaart}/leaderboard/{id}` | Editor, Admin |

Een schrijfverzoek zonder aanmelding geeft 401, een aangemelde gebruiker zonder Editor- of Admin-rol 403 en een
verzoek zonder geldig CSRF-token 400.
De statuscodes per route en de bijbehorende tests staan in [TESTEN.md](TESTEN.md).

## Geography Quiz

Er zijn drie kaarten, elk met een eigen top 10: `/play/us-states` (50 staten), `/play/europe` (50 landen) en
`/play/africa` (54 landen). Er wordt een staat of land genoemd en je klikt het aan op de kaart, ook te spelen met
het toetsenbord. Het spel draait helemaal in de browser: die kiest de volgorde, meet de tijd en telt de goede
antwoorden. Alleen een uitslag met een naam gaat naar de API, zonder account. De naam is zoals bij een arcadekast
drie letters of cijfers, in hoofdletters. De API controleert dat de uitslag kan (minstens 1 goed en niet meer dan
de kaart heeft, minstens 20 seconden), maar niet of hij echt gespeeld is: een Editor of Admin haalt een verzonnen
uitslag van het scorebord. Een onbekende kaart geeft 404.

De kaart van de VS komt van Wikimedia Commons en is publiek domein (CC0).
Europa en Afrika komen van Natural Earth (publiek domein), met de grenzen zoals Nederland ze ziet.
De Westelijke Sahara staat op de kaart, maar wordt niet gevraagd. Abyei hoort bij Soedan, zoals voor 2011, en de
Ilemi-driehoek bij Kenia, dat het bestuurt. Bir Tawil hoort bij Soedan: het ligt ten zuiden van de grens van 1899
die de kaart volgt.

Een project kan een "Try it"-link hebben: een pagina op deze site of een https-adres.
Het adres `/try/hanepoten` is geen pagina: daarmee wordt de knop een schakelaar die de hele site tijdens het
bezoek in mijn handschrift zet.

## In een taalmodel

`/explained` volgt één zin stap voor stap door een vereenvoudigd taalmodel: tokens, embeddings, lagen met attention
en de kansen voor het volgende token. In de laatste stap wissel je een feature, zoals in gepubliceerd onderzoek naar
mechanistic interpretability. Het model is getekend, niet getraind: de getallen komen uit een vaste seed, alleen de
uitkomsten van de wissels volgen het onderzoek. De pagina speelt vanzelf af en wacht na elke stap tot het bijschrift
te lezen is; zonder animaties springt elke stap meteen naar zijn eind. Alles draait in de browser. Alleen de link
onderaan gebruikt de API: die gaat naar de blogpost die naar `/explained` linkt.

In de tekst van een blogpost worden paden op deze site (`/explained`) en https-adressen klikbare links.

## Testen

Stop eerst de API, anders kan `dotnet test` de bestanden niet overschrijven. Vanuit de hoofdmap:

```bash
dotnet test
```

```
Passed!  - Failed:     0, Passed:    92, Skipped:     0, Total:    92, Duration: 3 s - PortfolioApi.Tests.dll (net10.0)
```

De tests draaien op een eigen SQLite-database in het geheugen; SQL Server en internet zijn niet nodig.

De productieversie van de frontend bouwen:

```bash
cd client
npm run build
```

```
vite v8.3.8 building client environment for production...
✓ 79 modules transformed.
dist/index.html                    1.50 kB │ gzip:  0.63 kB
dist/assets/index-BS-jMLhY.css    32.70 kB │ gzip:  7.68 kB
dist/assets/index-CnPUzFhG.js    231.78 kB │ gzip: 74.93 kB
✓ built in 146ms
```

(Lettertypen en afbeeldingen zijn weggelaten.)

Coverage meten (eenmalig `dotnet tool install -g dotnet-reportgenerator-globaltool`):

```bash
dotnet test --settings PortfolioApi.Tests/coverage.runsettings --results-directory TestResults
reportgenerator -reports:"TestResults/**/coverage.cobertura.xml" -targetdir:coveragereport -reporttypes:"Html;TextSummary"
```

## Online

https://yannickvanvulpen.com

```mermaid
flowchart LR
    B["Browser"] -->|"HTTPS"| W["portfolio-web<br>Nginx, openbaar"]
    W -->|"/api/..."| A["portfolio-api<br>alleen intern bereikbaar"]
    A -->|"TLS"| D[("Azure SQL Database<br>PortfolioDb")]
    R["Azure Container Registry"] -.->|"images"| W
    R -.->|"images"| A
```

### Publiceren

Een push naar `main` start `.github/workflows/ci-cd.yml`. Handmatig kan ook: Actions → CI en CD → Run workflow.

| Job | Doet | Wanneer |
|---|---|---|
| `verify` | Backendtests en de productiebuild van React | Elke pull request en elke push naar `main` |
| `publish` | Bouwt de twee images en zet ze in de registry, met de commit als versienummer | Alleen vanaf `main`, als `verify` slaagt |
| `deploy` | Laat Azure de nieuwe images draaien en controleert of de site projecten teruggeeft | Als `publish` slaagt |

Mislukt een test of de build, dan wordt er niets gepubliceerd. Het testproject zit niet in de images.

### Database en migraties

De API voert nieuwe EF Core-migraties zelf uit als ze start. De gegevens staan in Azure SQL en niet in een
container, dus ze blijven bestaan bij een nieuwe versie.

### Geheimen

| Wat | Waar |
|---|---|
| GitHub → Azure | Geen wachtwoord: GitHub logt in met OpenID Connect |
| API → database | Geen wachtwoord: de API logt in met haar managed identity |
| Containers → registry | Geen wachtwoord: ook met een managed identity |
| GitHub-token, Resend-sleutel en mailadres | Secrets van de Container App `portfolio-api` |
| Privacyzone van de activiteiten | Secrets van de Container App `portfolio-api` |
| Lokaal databasewachtwoord | `.env`, staat niet in Git |

### Afhankelijkheden

- npm voert geen installatiescripts van pakketten uit (`client/.npmrc`). Een besmet pakket kan zo bij `npm ci` geen
  code draaien. `npm run dev` en `npm run build` werken gewoon.
- Dependabot (`.github/dependabot.yml`) stelt elke maandag updates voor npm, NuGet en GitHub Actions voor, maar pas als
  een versie een week oud is. Een besmette versie is dan meestal al ontdekt en verwijderd. Elke update komt als pull
  request binnen en gaat pas online na de tests en een merge.
