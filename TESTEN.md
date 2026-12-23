# Testen

Testproject: [`PortfolioApi.Tests`](PortfolioApi.Tests), in de solution `PortfolioApi.slnx`.

```bash
dotnet test
```

Uitkomst: 97 tests, alle geslaagd.

## Aanpak

De tests roepen de API aan via HTTP. `WebApplicationFactory` start de echte API in het geheugen, met dezelfde
controllers, Identity-configuratie, cookie en policies. Alleen de
database en de mailservice zijn vervangen: SQLite in het geheugen, per testklasse een eigen database met de
seed data, en een nep-Resend die mails alleen bewaart. De tests komen nooit aan `PortfolioDb` en versturen
nooit een echte mail.

De testclient haalt voor elke schrijfactie een CSRF-token op, net als de React-app.

Elke test heeft de blokken `// Arrange`, `// Act` en `// Assert`. Na een POST, PUT of DELETE kijkt de test in
de database wat er met de gegevens is gebeurd. Bij een geweigerd verzoek controleert de test dat er niets is
veranderd.

Een `[Theory]` draait één keer per regel `[InlineData]`. `…AsEditorOrAdmin…` draait dus als Editor én als
Admin, `Write_…` voor POST, PUT en DELETE.

## Routes en tests

Projecten: `ProjectsRoutesTests`, blogposts: `BlogPostsRoutesTests`. Beide klassen hebben deze tests.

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

Screenshots bij projecten (uitbreiding): ook in `ProjectsRoutesTests`. De tests voor `POST` en `PUT` hierboven
controleren daarnaast de screenshots: opgeslagen in de volgorde van het verzoek, en bij `PUT` vervangen ze de oude.
Bij `DELETE` verdwijnen de screenshots van het project ook.

| Route | Verwacht | Test |
|---|---|---|
| `GET /api/projects/{id}` | 200, screenshots in volgorde | `GetById_ProjectWithScreenshots_Returns200WithThemInGalleryOrder` |
| `POST /api/projects` | 400 bij een adres dat niet met `/` of `https://` begint, of met `//` of `/\` (een andere site), niets opgeslagen | `Create_AsEditorWithInvalidScreenshotAddress_Returns400AndStoresNothing` |
| | 400 zonder beschrijving, niets opgeslagen | `Create_AsEditorWithoutScreenshotDescription_Returns400AndStoresNothing` |
| | 400 bij hetzelfde screenshot twee keer, niets opgeslagen | `Create_AsEditorWithTheSameScreenshotTwice_Returns400AndStoresNothing` |
| | 400 bij meer dan 10, niets opgeslagen | `Create_AsEditorWithMoreThanTenScreenshots_Returns400AndStoresNothing` |
| | 201 met een "Try it"-link op deze site of https | `Create_AsEditorWithTryItLink_Returns201AndStoresTheLink` |
| | 400 bij een "Try it"-link als `javascript:` of `//`, niets opgeslagen | `Create_AsEditorWithInvalidTryItLink_Returns400AndStoresNothing` |

Foto's bij blogposts volgen dezelfde regels (`ImageRules`), getest in `BlogPostsRoutesTests`.

| Route | Verwacht | Test |
|---|---|---|
| `POST /api/blogposts` | 400 bij `//`, `http://` of `javascript:`, niets opgeslagen | `Create_AsEditorWithInvalidPhotoAddress_Returns400AndStoresNothing` |
| `PUT /api/blogposts/{id}` | 400 bij dezelfde foto twee keer, niets veranderd | `Update_AsEditorWithTheSamePhotoTwice_Returns400AndChangesNothing` |

Registratie en login: `AuthRoutesTests`.

| Route | Verwacht | Test |
|---|---|---|
| `POST /api/auth/register` | 201, alleen rol Gast | `Register_ValidEmailAndPassword_Returns201AndGivesOnlyTheRoleGast` |
| | 400, geen account | `Register_WeakPassword_Returns400AndCreatesNoAccount` |
| `POST /api/auth/login` | 200 + cookie | `Login_CorrectPassword_Returns200AndAnAuthenticationCookie` |
| | 401, geen cookie | `Login_WrongPassword_Returns401WithoutCookie` |
| | 401 na 3 foute pogingen | `Login_AfterThreeWrongPasswords_IsLockedOutEvenWithTheRightPassword` |
| | oude cookie 401 na rolwijziging, nieuwe login heeft de nieuwe rol | `Login_AfterRoleChange_OldCookieReturns401AndNewLoginHasTheNewRole` |

CSRF: `CsrfTests`. De gebruiker is aangemeld, maar het token ontbreekt of is verzonnen.

| Route | Verwacht | Test |
|---|---|---|
| `POST /api/projects` | als Editor 400, niets opgeslagen | `Create_AsEditorWithoutValidCsrfToken_Returns400AndStoresNothing` |
| `POST /api/auth/logout` | 400, nog steeds aangemeld | `Logout_WithoutValidCsrfToken_Returns400AndStaysSignedIn` |

Beheerroutes (uitbreiding): `AdminRoutesTests`. Alleen de beveiliging is getest, omdat deze routes rechten
uitdelen en gebruikersgegevens tonen.

| Route | Verwacht | Test |
|---|---|---|
| `GET /api/admin/users`, `POST /api/admin/users/{id}/editor` | zonder aanmelding 401, als Editor 403, rollen ongewijzigd | `AdminRoute_NotAdmin_IsRefusedAndChangesNothing` |
| `POST /api/admin/users/{id}/editor` | als Admin 200, de Gast is Editor en moet opnieuw inloggen | `GrantEditor_AsAdminForAGuest_Returns200AndTheGuestMustSignInAgain` |

Contactformulier (uitbreiding): `ContactRoutesTests`.

| Route | Verwacht | Test |
|---|---|---|
| `POST /api/contact` | 204, mail met het adres van de bezoeker als antwoordadres | `Send_ValidMessage_Returns204AndMailsTheOwnerWithTheVisitorAsReplyAddress` |
| | 400, niets verstuurd | `Send_InvalidEmail_Returns400AndSendsNothing` |
| | spambot: 204, niets verstuurd | `Send_InvisibleFieldFilledIn_Returns204ButSendsNothing` |
| | 429 na 10 berichten in een uur | `Send_MoreThanTenInAnHour_Returns429AndSendsNoMore` |

US States Quiz (uitbreiding): `QuizRoutesTests`. Elke test heeft een eigen database. De tests wachten niet op de
klok, maar zetten het begin of einde van een spel terug in de database.

| Route | Verwacht | Test |
|---|---|---|
| `POST /api/quiz/us-states/games` | 201, alle 50 staten één keer, spel opgeslagen | `Start_Returns201WithEveryStateOnceAndStoresTheGame` |
| | ruimt spellen zonder naam van meer dan een dag op, het scorebord blijft | `Start_RemovesUnnamedGamesOlderThanADayButKeepsTheLeaderboard` |
| | 429 na 300 spellen in een uur | `Start_MoreThanTheHourlyLimit_Returns429` |
| `POST /games/{id}/finish` | 200, tijd gemeten door de server | `Finish_AllCorrect_Returns200WithTheTimeMeasuredByTheServer` |
| | telt alleen de goede antwoorden | `Finish_SomeWrong_CountsOnlyTheCorrectAnswers` |
| | sneller dan 15 seconden: niet naar het scorebord | `Finish_FasterThanAPersonCanClick_DoesNotQualifyForTheLeaderboard` |
| | niet beter dan de top 10: niet naar het scorebord | `Finish_NotBetterThanTheTop10_DoesNotQualify` |
| | 409 bij een tweede keer, eerste uitslag blijft | `Finish_Twice_Returns409AndKeepsTheFirstResult` |
| | 404 bij een onbekend spel | `Finish_UnknownGame_Returns404` |
| | 404 na meer dan een uur | `Finish_StartedMoreThanAnHourAgo_Returns404` |
| | 400 bij 49 antwoorden of een onbekende code, spel blijft open | `Finish_InvalidAnswers_Returns400AndLeavesTheGameOpen` |
| `POST /games/{id}/name` | 204, op het scorebord | `Name_QualifyingResult_Returns204AndPutsItOnTheLeaderboard` |
| | 409 bij een tweede naam, eerste blijft | `Name_Twice_Returns409AndKeepsTheFirstName` |
| | 409 na meer dan 15 minuten | `Name_MoreThan15MinutesAfterFinishing_Returns409` |
| | 409 voor een spel dat nog loopt | `Name_GameNotFinished_Returns409` |
| | 400 bij een te korte, te lange of onveilige naam | `Name_InvalidNickname_Returns400` |
| `GET /leaderboard` | meeste goed eerst, dan snelste, alleen de top 10 | `Leaderboard_RanksMostCorrectFirstThenFastest_AndShowsOnlyTheTop10` |
| `DELETE /leaderboard/{id}` | zonder aanmelding 401, als Gast 403, uitslag blijft | `RemoveFromLeaderboard_Anonymous_Returns401AndAsGuest403` |
| | als Editor 204, uitslag weg | `RemoveFromLeaderboard_AsEditor_Returns204AndRemovesTheResult` |

## Coverage

```bash
dotnet test --settings PortfolioApi.Tests/coverage.runsettings --results-directory TestResults
reportgenerator -reports:"TestResults/**/coverage.cobertura.xml" -targetdir:coveragereport -reporttypes:"Html;TextSummary"
```

`coverage.runsettings` meet alleen de code van de API, zonder de gegenereerde migraties.

| | Hele API | CRUD (controllers en services van projecten en blogposts) |
|---|---|---|
| Lines | 86,6 % | 100 % |
| Branches | 69,9 % | 80 % |

De tests dekken wat de opdracht vraagt (de tien CRUD-routes, registratie en login) en de beveiliging van de
beheerroutes. Elke regel van de CRUD-code wordt uitgevoerd. Twee takken niet: `DELETE` met een onbekend id
(een onbekend id is getest bij `GET` en `PUT`) en een request zonder tags of afbeeldingen. Verder is niet
getest:

- **De GitHub-activiteit op de homepagina:** met de hand getest, ook met GitHub onbereikbaar.
- **Het contactformulier:** een storing bij Resend. Met de hand getest met een ongeldige sleutel.
- **De beheerroute:** de gevallen 404 en 409. Die zijn met de hand getest tegen een SQL Server-database.
- **`Program.cs`:** de migraties bij het starten en Swagger. In de tests staan die uit.
- **De quiz:** een naam voor een onbekend spel (404). Het spelen zelf, met muis en toetsenbord, is met de hand en
  in een browser getest.
- **`AuthController`:** `logout`, `me` en het terugdraaien van een registratie als de rol Gast ontbreekt.
