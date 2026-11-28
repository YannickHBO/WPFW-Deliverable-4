# Testen

Testproject: [`PortfolioApi.Tests`](PortfolioApi.Tests), in de solution `PortfolioApi.slnx`.

```bash
dotnet test
```

Uitkomst: 47 tests, alle geslaagd.

## Aanpak

De tests roepen de API aan via HTTP. `WebApplicationFactory` start de echte API in het geheugen, met dezelfde
controllers, Identity-configuratie, cookie en policies. Alleen de omgeving is vervangen:

- **Database:** SQLite in het geheugen, per testklasse een eigen database met de seed data. De tests komen
  nooit aan `PortfolioDb`.
- **GitHub:** een nep-versie (`FakeGitHubCommitClient`). De commit-sync staat uit.

Elke test heeft de blokken `// Arrange`, `// Act` en `// Assert`. Na een POST, PUT of DELETE kijkt de test in
de database wat er met de gegevens is gebeurd. Bij een geweigerd verzoek controleert de test dat er niets is
veranderd.

Een `[Theory]` draait één keer per regel `[InlineData]`. `…AsEditorOrAdmin…` draait dus als Editor én als
Admin, `Write_…` voor POST, PUT en DELETE.

## Routes en tests

Projecten: `ProjectsRoutesTests`, blogposts: `BlogPostsRoutesTests`. Beide klassen hebben dezelfde tests.

| Route | Toegang | Verwacht | Test |
|---|---|---|---|
| `GET /api/{projects,blogposts}` | Iedereen | 200 | `GetAll_Anonymous_Returns200With…` |
| `GET /api/{…}/{id}` | Iedereen | 200 | `GetById_ExistingId_Returns200With…` |
| | | 404 | `GetById_UnknownId_Returns404` |
| `POST /api/{…}` | Editor, Admin | 201, opgeslagen | `Create_AsEditorOrAdmin_Returns201AndStores…` |
| | | 400, niets opgeslagen | `Create_AsEditorWithInvalidBody_Returns400AndStoresNothing` |
| `PUT /api/{…}/{id}` | Editor, Admin | 200, gewijzigd | `Update_AsEditorOrAdmin_Returns200AndStoresTheChanges` |
| | | 404 | `Update_AsEditorUnknownId_Returns404` |
| `DELETE /api/{…}/{id}` | Editor, Admin | 204, verwijderd | `Delete_AsEditorOrAdmin_Returns204AndRemoves…` |
| `POST`, `PUT`, `DELETE` | Zonder aanmelding | 401, niets veranderd | `Write_Anonymous_Returns401AndChangesNothing` |
| `POST`, `PUT`, `DELETE` | Gast | 403, niets veranderd | `Write_AsGuest_Returns403AndChangesNothing` |

Registratie en login: `AuthRoutesTests`.

| Route | Verwacht | Test |
|---|---|---|
| `POST /api/auth/register` | 201, alleen rol Gast | `Register_ValidEmailAndPassword_Returns201AndGivesOnlyTheRoleGast` |
| | 400, geen account | `Register_WeakPassword_Returns400AndCreatesNoAccount` |
| `POST /api/auth/login` | 200 + cookie | `Login_CorrectPassword_Returns200AndAnAuthenticationCookie` |
| | 401, geen cookie | `Login_WrongPassword_Returns401WithoutCookie` |
| | 401 na 3 foute pogingen | `Login_AfterThreeWrongPasswords_IsLockedOutEvenWithTheRightPassword` |
| | oude cookie 401 na rolwijziging, nieuwe login heeft de nieuwe rol | `Login_AfterRoleChange_OldCookieReturns401AndNewLoginHasTheNewRole` |

Beheerroutes (uitbreiding): `AdminRoutesTests`. Alleen de beveiliging is getest, omdat deze routes rechten
uitdelen en gebruikersgegevens tonen.

| Route | Verwacht | Test |
|---|---|---|
| `GET /api/admin/users`, `POST /api/admin/users/{id}/editor`, `POST /api/admin/sync-commits` | zonder aanmelding 401, als Editor 403, rollen ongewijzigd | `AdminRoute_NotAdmin_IsRefusedAndChangesNothing` |
| `POST /api/admin/users/{id}/editor` | als Admin 200, de Gast is Editor en moet opnieuw inloggen | `GrantEditor_AsAdminForAGuest_Returns200AndTheGuestMustSignInAgain` |

## Coverage

```bash
dotnet test --settings PortfolioApi.Tests/coverage.runsettings --results-directory TestResults
reportgenerator -reports:"TestResults/**/coverage.cobertura.xml" -targetdir:coveragereport -reporttypes:"Html;TextSummary"
```

`coverage.runsettings` meet alleen de code van de API, zonder de gegenereerde migraties.

| | Hele API | CRUD (controllers en services van projecten en blogposts) |
|---|---|---|
| Lines | 75,9 % | 100 % |
| Branches | 48,1 % | 80 % |

De tests dekken wat de opdracht vraagt (de tien CRUD-routes, registratie en login) en de beveiliging van de
beheerroutes. Elke regel van de CRUD-code wordt uitgevoerd. Twee takken niet: `DELETE` met een onbekend id
(een onbekend id is getest bij `GET` en `PUT`) en een request zonder tags of afbeeldingen. Verder is niet
getest:

- **De werking van de uitbreidingen:** de commit-sync en de gevallen 404/409 van de beheerroute. Die zijn met
  de hand getest tegen een SQL Server-database en de echte GitHub API.
- **`Program.cs`:** de migraties bij het starten en Swagger. In de tests staan die uit.
- **`AuthController`:** `logout`, `me` en het terugdraaien van een registratie als de rol Gast ontbreekt.
