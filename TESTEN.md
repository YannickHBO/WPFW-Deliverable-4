# Testen

Testproject: [`PortfolioApi.Tests`](PortfolioApi.Tests), in de solution `PortfolioApi.slnx`.

```bash
dotnet test
```

Uitkomst: 92 tests, alle geslaagd.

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
| | 201 met een voor/na-paar: opgeslagen welk screenshot de "na"-versie is | `Create_AsEditorWithABeforeAfterPair_StoresWhichScreenshotIsTheAfterOne` |
| | 400 bij een "na"-screenshot zonder "voor"-screenshot erboven (het eerste, of na een ander "na"), niets opgeslagen | `Create_AsEditorWithAnAfterScreenshotWithoutABefore_Returns400AndStoresNothing` |

Foto's bij blogposts volgen dezelfde regels (`ImageRules`), getest in `BlogPostsRoutesTests`.

| Route | Verwacht | Test |
|---|---|---|
| `POST /api/blogposts` | 400 bij `//`, `http://` of `javascript:`, niets opgeslagen | `Create_AsEditorWithInvalidPhotoAddress_Returns400AndStoresNothing` |
| `PUT /api/blogposts/{id}` | 400 bij dezelfde foto twee keer, niets veranderd | `Update_AsEditorWithTheSamePhotoTwice_Returns400AndChangesNothing` |

Nederlandse versie van posts en projecten (uitbreiding): een Nederlandse titel en tekst, elk los optioneel. Waar er
geen is, toont de site de Engelse.

| Route | Verwacht | Test |
|---|---|---|
| `GET /api/blogposts/{id}` | geschreven posts uit de seed hebben een Nederlandse versie, de commits niet | `GetById_SeededPosts_HaveTheirDutchVersionExceptTheCommits` |
| `PUT /api/blogposts/{id}` | 200, Nederlandse tekst opgeslagen; een leeg veld daarna wordt `null` (geen Nederlandse versie) | `Update_AsEditorWithDutchTextsThenWithout_StoresThemThenNoDutchVersion` |
| `POST /api/blogposts` | 400 bij een Nederlandse titel van meer dan 150 tekens, niets opgeslagen | `Create_AsEditorWithTooLongDutchTitle_Returns400AndStoresNothing` |
| `GET /api/projects/{id}` | project uit de seed heeft een Nederlandse versie | `GetById_SeededProject_HasItsDutchVersion` |
| `POST /api/projects` | 201 met alleen een Nederlandse beschrijving: titel blijft `null` | `Create_AsEditorWithOnlyADutchDescription_StoresItAndNoDutchTitle` |
| | 400 bij een Nederlandse beschrijving van meer dan 2000 tekens, niets opgeslagen | `Create_AsEditorWithTooLongDutchDescription_Returns400AndStoresNothing` |

Meldingen in de taal van de site (uitbreiding): de React-app stuurt `Accept-Language` mee, en de API antwoordt in het
Nederlands als dat de eerste taal is, anders in het Engels (`LanguageTests`).

| Route | Verwacht | Test |
|---|---|---|
| `POST /api/contact` | `nl`: 400 met Nederlandse meldingen per veld en een Nederlandse titel | `Validation_InDutch_ReturnsDutchMessagesAndTitle` |
| | zonder taal: precies de Engelse meldingen van ASP.NET Core zelf | `Validation_WithoutLanguage_ReturnsAspNetCoresOwnEnglishMessages` |
| `POST /api/auth/login` | 401 met de melding in de eerste gevraagde taal; Duits wordt Engels | `OwnMessage_FollowsTheFirstLanguageAsked` |
| `POST /api/auth/register` | `nl`: de wachtwoordregels van Identity in het Nederlands | `Register_WeakPasswordInDutch_ReturnsIdentitysRulesInDutch` |
| `GET /api/projects/{id}` | `nl`: 404 met de titel "Niet gevonden" | `NotFound_InDutch_HasADutchTitle` |
| `POST /api/demo/plan`, `/plans` | schemanaam, sessies en notities van de demo in de gevraagde taal | `DemoPlan_HasItsTextsInTheLanguageAsked` |
| | elke tekst van de demo heeft een Nederlandse versie | `DemoDutch_HasEveryTextOfTheDemo` |

Foto's en screenshots uploaden: `PhotosRoutesTests`, en `PhotoRulesTests` voor het weghalen van de metadata. De
testbestanden zijn verzonnen JPEG's met een GPS-tekst en een opmerking erin (`JpegFiles`), en verzonnen PNG's met
tekst-, EXIF- en tijdchunks (`PngFiles`).

| Route | Verwacht | Test |
|---|---|---|
| `POST /api/photos` | 201 met het adres; op dat adres de foto zonder locatie en opmerking | `Upload_AsEditor_Returns201AndServesThePhotoWithoutItsLocation` |
| | het adres werkt in een blogpost | `Upload_AddressCanBeUsedInABlogPost` |
| | 201 voor een PNG-screenshot; op dat adres een PNG zonder tekst, EXIF en tijd | `Upload_ScreenshotAsEditor_Returns201AndServesItAsAPngWithoutItsMetadata` |
| | het adres werkt als projectscreenshot | `Upload_AddressCanBeUsedAsAProjectScreenshot` |
| | 400 bij iets anders dan een JPEG of PNG, niets opgeslagen | `Upload_NotAJpegOrPng_Returns400AndStoresNothing` |
| | 401 zonder login, 403 als Gast, niets opgeslagen | `Upload_Anonymous_Returns401AndStoresNothing`, `Upload_AsGuest_Returns403AndStoresNothing` |
| `GET /api/photos/{id}` | 200, mag een jaar bewaard worden | `Get_StoredPhoto_MayBeKeptByTheBrowser` |
| | 404 bij een onbekende foto | `Get_UnknownPhoto_Returns404` |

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

Geography Quiz (uitbreiding): `QuizRoutesTests`. Het spel zelf draait in de browser; de API bewaart alleen
uitslagen met een naam, met een top 10 per kaart. Elke test heeft een eigen database. De meeste tests gebruiken de
kaart van de VS; de laatste vijf kijken naar wat per kaart verschilt.

| Route | Verwacht | Test |
|---|---|---|
| `POST /api/quiz/us-states/scores` | 201, op het scorebord | `Submit_ValidScore_Returns201AndPutsItOnTheLeaderboard` |
| | 400 bij 0 of 51 goed, minder dan 20 seconden of meer dan een dag, niets opgeslagen | `Submit_ImpossibleScore_Returns400AndStoresNothing` |
| | 400 bij een te korte, te lange of onveilige naam, niets opgeslagen | `Submit_InvalidNickname_Returns400AndStoresNothing` |
| | 429 na 60 uitslagen in een uur | `Submit_MoreThanTheHourlyLimit_Returns429AndStoresNoMore` |
| `GET /leaderboard` | meeste goed eerst, dan snelste, alleen de top 10 | `Leaderboard_RanksMostCorrectFirstThenFastest_AndShowsOnlyTheTop10` |
| `DELETE /leaderboard/{id}` | zonder aanmelding 401, als Gast 403, uitslag blijft | `Remove_Anonymous_Returns401AndAsGuest403` |
| | als Editor 204, uitslag weg | `Remove_AsEditor_Returns204AndRemovesTheResult` |
| `POST /api/quiz/europe/scores`, `/africa/scores` | 201 bij 50/50 en 54/54, met het totaal van die kaart | `Submit_AllOfTheMap_Returns201WithTheTotalOfThatMap` |
| | 400 bij 51 en 55 goed, niets opgeslagen | `Submit_MoreThanTheMapHas_Returns400AndStoresNothing` |
| `/api/quiz/asia/...` | 404, niets opgeslagen | `UnknownMap_Returns404AndStoresNothing` |
| `GET /leaderboard` per kaart | alleen de uitslagen van die kaart | `Leaderboard_ShowsOnlyTheResultsOfItsOwnMap` |
| `DELETE` via een andere kaart | 404, uitslag blijft | `Remove_ThroughAnotherMap_Returns404AndKeepsTheResult` |

De hardlooppagina (uitbreiding): de chronische trainingsbelasting (CTL) per week, het tempo op de loopband bij 140 bpm
per kwartaal, de dagen van een marathon en de gepubliceerde blessures met hun gebruikelijke hersteltijd en de gepubliceerde vakanties, uit alle loopjes samen (`RunningTrendsTests`). De berekening zelf is getest in
`Unit/RunningTrendsTests`: Banisters TRIMP, een gat in de metingen als pauze, alleen rustige loopbandloopjes met een
afstand, de mediaan per kwartaal, een marathon vanaf 42 km.

| Route | Verwacht | Test |
|---|---|---|
| `GET /api/running/trends` | zonder aanmelding 200 met de totalen van alle loopjes, ook niet-gepubliceerde; een hike telt niet mee | `Get_Anonymous_TotalsOfAllRuns_PublishedOrNot` |
| | zonder loopjes lege lijsten | `Get_NoRuns_EmptyLists` |
| | na een gecorrigeerde afstand of een nieuw loopje opnieuw berekend, niet het bewaarde antwoord | `Get_AfterANewRunOrACorrection_WorkedOutAgain` |
| | van een marathon alleen de datum, ook als het loopje niet gepubliceerd is; een loopje van 33,6 km telt niet | `Get_AMarathon_GivesOnlyItsDate` |
| | alleen gepubliceerde blessures en vakanties, zonder notitie; een net gepubliceerde blessure staat er meteen in; een blessure met een type krijgt zijn gebruikelijke hersteltijd mee, een zonder type niet; een vakantie met begin en eind, ziekte telt niet mee | `Get_InjuriesAndHolidays_OnlyPublished_WithoutTheirNote_AndAtOnceAfterPublishing` |

## Coverage

```bash
dotnet test --settings PortfolioApi.Tests/coverage.runsettings --results-directory TestResults
reportgenerator -reports:"TestResults/**/coverage.cobertura.xml" -targetdir:coveragereport -reporttypes:"Html;TextSummary"
```

`coverage.runsettings` meet alleen de code van de API, zonder de gegenereerde migraties.

| | Hele API | CRUD (controllers en services van projecten en blogposts) |
|---|---|---|
| Lines | 85,8 % | 100 % |
| Branches | 69 % | 80 % |

De tests dekken wat de opdracht vraagt (de tien CRUD-routes, registratie en login) en de beveiliging van de
beheerroutes. Elke regel van de CRUD-code wordt uitgevoerd. Twee takken niet: `DELETE` met een onbekend id
(een onbekend id is getest bij `GET` en `PUT`) en een request zonder tags of afbeeldingen. Verder is niet
getest:

- **De GitHub-activiteit op de homepagina:** met de hand getest, ook met GitHub onbereikbaar.
- **Het contactformulier:** een storing bij Resend. Met de hand getest met een ongeldige sleutel.
- **De beheerroute:** de gevallen 404 en 409. Die zijn met de hand getest tegen een SQL Server-database.
- **`Program.cs`:** de migraties bij het starten en Swagger. In de tests staan die uit.
- **De quiz:** het spelen zelf, met muis en toetsenbord, is met de hand en in een browser getest.
- **`AuthController`:** `logout`, `me` en het terugdraaien van een registratie als de rol Gast ontbreekt.
