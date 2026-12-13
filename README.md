# WPFWDesigns Portfolio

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
scripts/               assign-role.sql: rol toekennen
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

## Lokaal starten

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

Een schrijfverzoek zonder aanmelding geeft 401, een aangemelde gebruiker zonder Editor- of Admin-rol 403 en een
verzoek zonder geldig CSRF-token 400.
De statuscodes per route en de bijbehorende tests staan in [TESTEN.md](TESTEN.md).

## Testen

Stop eerst de API, anders kan `dotnet test` de bestanden niet overschrijven. Vanuit de hoofdmap:

```bash
dotnet test
```

```
Passed!  - Failed:     0, Passed:    52, Skipped:     0, Total:    52, Duration: 2 s - PortfolioApi.Tests.dll (net10.0)
```

De tests draaien op een eigen SQLite-database in het geheugen; SQL Server en internet zijn niet nodig.

De productieversie van de frontend bouwen:

```bash
cd client
npm run build
```

```
vite v8.3.6 building client environment for production...
✓ 72 modules transformed.
dist/index.html                    0.59 kB │ gzip:  0.37 kB
dist/assets/index-BQlI4FCA.css    27.67 kB │ gzip:  6.45 kB
dist/assets/index-BgXvT-rU.js    221.75 kB │ gzip: 71.60 kB
✓ built in 146ms
```

(Lettertypen en afbeeldingen zijn weggelaten.)

Coverage meten (eenmalig `dotnet tool install -g dotnet-reportgenerator-globaltool`):

```bash
dotnet test --settings PortfolioApi.Tests/coverage.runsettings --results-directory TestResults
reportgenerator -reports:"TestResults/**/coverage.cobertura.xml" -targetdir:coveragereport -reporttypes:"Html;TextSummary"
```

## Online

| | Adres |
|---|---|
| Frontend (Netlify) | https://wpfwdesigns.netlify.app (voorlopig privé) |
| API (Azure App Service) | https://wpfwdesigns-api.azurewebsites.net |

Een push naar `main` draait de tests en deployt daarna de API (GitHub Actions) en de frontend (Netlify).
