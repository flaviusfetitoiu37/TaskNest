# Testare

Documentul descrie ce testam, cu ce date, ce rezultate am obtinut si ce limitari cunoastem.

## Strategie

| Nivel | Ce verifica | Unde |
|-------|-------------|------|
| Teste unitare frontend | Functii de formatare si clientul API (antete, erori, sesiune) | `frontend/tests/format.test.js`, `api-client.test.js` |
| Teste de contract pentru API | Rutele, validarile, drepturile de acces si codurile de eroare, pe serverul simulat | `frontend/tests/mock-api.test.js` |
| Teste de interfata | Scenariile de utilizare UC-01 .. UC-04 prin pagini, cu Testing Library | `frontend/tests/ui.test.jsx` |
| Teste unitare backend | Serviciile (autentificare, liste, sarcini, buget, rezervari, statistici) pe baza de date in memorie | `backend/TaskNest.Api.Tests/` |
| Scenarii manuale | Fluxul complet browser, API, PostgreSQL | tabelul din sectiunea "Scenarii manuale" |

Serverul simulat din `frontend/src/mock/` reproduce rutele si mesajele API-ului din .NET. Testele lui arata ca frontend-ul respecta contractul, dar nu inlocuiesc testele backend-ului real.

## Date de test

Conturile si datele sunt aceleasi in serverul simulat si in `DbSeeder.SeedDemoAsync` din backend.

| Cont | E-mail | Parola | Ce are |
|------|--------|--------|--------|
| Ana Popescu | ana@exemplu.ro | Parola123 | Proprietara listelor Cumparaturi, Apartament, Facultate; bugetul lunii curente si al celei trecute |
| Mihai Ionescu | mihai@exemplu.ro | Parola123 | Membru in Cumparaturi si Apartament; fara tranzactii |
| Ioana Marin | ioana@exemplu.ro | Parola123 | Membra in Cumparaturi |
| Administrator | admin@tasknest.local | Admin1234 | Poate adauga si dezactiva resurse |

Datele Anei:

- 27 de sarcini in 3 liste, dintre care 11 finalizate; 5 sarcini au termen in urmatoarele 7 zile
- 20 de tranzactii: pentru fiecare dintre ultimele doua luni, un venit de 2000 RON si cheltuieli de 1000 RON
- limite lunare: Mancare 500 RON, Transport 200 RON
- resurse: Masina de spalat, Uscator de rufe, Loc de parcare (dezactivata); 5 rezervari in zilele urmatoare

## Teste automate

Frontend (din folderul `frontend`):

```
npm test
```

Backend (din folderul `backend/TaskNest.Api.Tests`):

```
dotnet test
```

### Rezultate frontend

Rulate pe 4 decembrie 2026, cu Node.js 22 si Vitest 5:

| Fisier | Teste | Trecute |
|--------|-------|---------|
| `format.test.js` | 8 | 8 |
| `api-client.test.js` | 10 | 10 |
| `mock-api.test.js` | 44 | 44 |
| `ui.test.jsx` | 16 | 16 |
| **Total** | **78** | **78** |

`npm run build` se termina fara erori.

Verificare ca testele detecteaza defecte: am inlocuit temporar `> start` cu `>= start` in verificarea suprapunerii rezervarilor din serverul simulat, iar testul "respinge intervalele care se suprapun, dar accepta cele alaturate" a esuat, apoi a trecut dupa revenirea la varianta corecta.

### Teste backend

Proiectul `backend/TaskNest.Api.Tests` contine 49 de metode de test (xUnit), fiecare cu propria baza de date in memorie:

| Clasa | Ce acopera |
|-------|------------|
| `AuthServiceTests` | Inregistrare cu hash BCrypt si categorii implicite, e-mail duplicat (409), autentificare reusita si esuata (401), JWT |
| `ListServiceTests` | Liste proprii si partajate, drepturile proprietarului (403), invitare (404, 409), scoatere de membri, stergere cu sarcinile ei |
| `TaskServiceTests` | Adaugare cu titlu curatat, acces doar pentru membri, ordinea sarcinilor, `CompletedAt` la bifare, sarcini cu termen apropiat (maximum 5) |
| `BudgetServiceTests` | Totalul lunii, limitele pe categorie, limitele lunii (31 octombrie, 1 decembrie), luna invalida (400), categorie straina, categorii unice |
| `ReservationServiceTests` | Suprapuneri (409), intervale adiacente, interval invalid, din trecut sau mai lung de 24 de ore (400), resursa inactiva (404), anulare doar de autor sau admin (403) |
| `StatsServiceTests` | Totaluri, 5 saptamani incepand lunea, completari mai vechi de 5 saptamani |
| `DbSeederTests` | Datele de test se adauga o singura data, conturile se pot autentifica, administratorul din configurare |

Rezultat: neexecutate in mediul in care s-a pregatit acest document, care nu are .NET SDK. Se ruleaza cu `dotnet test`, iar rezultatul se trece aici.

| Data rularii | Teste trecute | Teste esuate | Rulat de |
|--------------|---------------|--------------|----------|
| de completat | de completat | de completat | de completat |

## Scenarii manuale

Se ruleaza cu aplicatia completa pornita (README, pasul 2: PostgreSQL, API, frontend cu `VITE_USE_MOCK=false`), pe conturile de test de mai sus.

| ID | Scenariu | Pasi | Rezultat asteptat | Rezultat obtinut |
|----|----------|------|-------------------|------------------|
| M-01 | Schema si datele initiale | Porneste API-ul cu profilul `postgres`, apoi `docker compose exec db psql -U tasknest -c "\dt"` | Apar tabelele `users`, `task_lists`, `list_members`, `tasks`, `categories`, `transactions`, `resources`, `reservations`; in `users` sunt 4 conturi | de completat |
| M-02 | Persistenta | Autentifica-te ca Ana, adauga o sarcina, opreste si reporneste API-ul, autentifica-te din nou | Sarcina exista dupa repornire | de completat |
| M-03 | UC-01: cont nou | `/register` cu un cont nou, apoi o lista noua | Contul si lista apar in `users` si `task_lists` si dupa reincarcarea paginii | de completat |
| M-04 | UC-02: lista partajata | Ana invita mihai@exemplu.ro in lista Facultate; Mihai adauga o sarcina; Ana reincarca lista | Ana vede sarcina, cu numele lui Mihai | de completat |
| M-05 | UC-03: buget | Ana adauga o cheltuiala de 150 RON la Mancare | Cheltuielile cresc cu 150, disponibilul scade cu 150, iar Mancare arata 150 RON mai mult din 500 RON | de completat |
| M-06 | UC-04: rezervare | Ana rezerva Masina de spalat maine 10:00 - 11:00; in Swagger, Mihai trimite `POST /api/reservations` pentru 10:30 - 11:30 in aceeasi zi | In interfata, intervalul apare ca "Ocupat (Ana Popescu)"; cererea din Swagger e respinsa cu 409 "Intervalul se suprapune cu o alta rezervare." | de completat |
| M-07 | Drepturi de acces | In Swagger, cu tokenul Ioanei: `GET /api/lists/2` | 403 "Nu ai acces la aceasta lista." | de completat |
| M-08 | Fara autentificare | In Swagger, fara token: `GET /api/lists` | 401 | de completat |
| M-09 | Validare in API | `POST /api/transactions` cu `amount` 0; `POST /api/auth/register` cu parola de 5 caractere; `GET /api/budget/summary?month=noiembrie` | 400, cu mesajele din [data-model.md](data-model.md#constrangeri-si-validari) | de completat |
| M-10 | Drepturi de administrator | `POST /api/resources` cu tokenul Anei, apoi cu al administratorului | 403, apoi 204 | de completat |
| M-11 | Responsive | Pagina principala, lista, buget, rezervari si statistici la 360 px si 1280 px | Fara scroll orizontal, text lizibil | Vezi mai jos |

### Verificare responsive (M-11)

Am facut capturi de ecran in Chrome la 360 px si la 1280 px pentru autentificare, lista, buget si rezervari. Nu apare scroll orizontal. Pagina principala si statisticile nu au fost verificate vizual dupa ultima modificare a interfetei.

## Erori gasite si corectate

| Problema | Cauza | Corectare |
|----------|-------|-----------|
| Pagina de autentificare nu se adapta pe ecran mic | In MUI 9, proprietatile `gap`, `alignItems`, `textAlign` etc. nu mai merg direct pe componente, ci doar in `sx` | Mutate in `sx` in 35 de locuri; verificat cu capturi la 360 px si 1280 px |
| Sumele din lista de tranzactii se rupeau pe doua randuri pe telefon | Textul sumei nu avea `white-space: nowrap` | `whiteSpace: 'nowrap'` si `flexShrink: 0` pe suma |
| Build esuat: `DeleteOutline` lipsa | In `@mui/icons-material` 9 icoana se numeste `DeleteOutlined` | Redenumita |

## Limitari cunoscute

- Testele backend nu au fost rulate inca, iar scenariile manuale M-01 .. M-10 asteapta rularea cu PostgreSQL.
- Schema se creeaza cu `EnsureCreatedAsync`, nu din migrari, pana cand se adauga prima migrare (vezi [data-model.md](data-model.md#persistenta)).
- Suprapunerea rezervarilor se verifica doar in serviciu. Doua cereri simultane pe acelasi interval ar putea trece amandoua, pentru ca lipseste o constrangere de excludere in PostgreSQL.
- Doua inregistrari simultane cu acelasi e-mail pot ajunge la indexul unic din baza de date si intorc 500, nu 409.
- Sarcinile se pot filtra doar dupa stare (toate, de facut, finalizate), nu si dupa termen (RF-12 este acoperita partial). Sarcinile cu termen apropiat apar pe pagina principala.
- Pe 360 px, la unele tranzactii, data si categoria trec pe doua randuri; textul ramane lizibil.
- Tokenul JWT este valabil 7 zile si se pastreaza in `localStorage`; nu exista token de reinnoire.
- API-ul ruleaza local pe HTTP; HTTPS (RN-02) se configureaza la publicare.
- Rezultatul `vite build` avertizeaza ca fisierul JavaScript depaseste 500 kB, deoarece nu exista impartire pe pagini.
