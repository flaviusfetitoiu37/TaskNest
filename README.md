# TaskNest

Aplicatie web pentru organizarea activitatilor de zi cu zi: sarcini, liste partajate, buget personal si rezervari simple de resurse.

Proiect la Tehnologii Web, anul universitar 2026-2027. Tema aleasa: P4, Organizarea activitatilor cotidiene.

## Problema

Cine isi organizeaza viata in familie sau cu colegii de apartament ajunge sa foloseasca mai multe lucruri deodata: o aplicatie de notite pentru sarcini, un grup de chat pentru lista de cumparaturi si un tabel pentru cheltuieli. Informatiile se pierd, nu sunt la zi si nu se stie cine a facut ce. TaskNest le aduna intr-un singur loc.

## Obiective

- Un utilizator nou isi poate face cont si prima lista in mai putin de un minut.
- O lista poate fi partajata cu alt utilizator, iar amandoi vad aceleasi modificari.
- Bugetul lunar se actualizeaza automat cand adaugi o cheltuiala.
- Doua rezervari pentru aceeasi resursa nu se pot suprapune.
- Interfata se foloseste bine si pe telefon, si pe calculator (verificata la 360 px si la 1280 px latime).

Fiecare obiectiv are un scenariu in [use-cases.md](docs/use-cases.md).

## Utilizatori vizati

- **Utilizator inregistrat**: isi gestioneaza sarcinile, bugetul si rezervarile.
- **Proprietar de lista**: cel care a creat lista, poate invita sau scoate membri.
- **Membru al unei liste**: poate vedea si modifica sarcinile din lista in care a fost invitat.
- **Administrator**: gestioneaza resursele care se pot rezerva.

## Functionalitati implementate

| Functionalitate | Pagina | Endpoint-uri |
|-----------------|--------|--------------|
| Inregistrare, autentificare, deconectare | `/register`, `/login` | `POST /api/auth/register`, `POST /api/auth/login` |
| Liste de sarcini: creare, redenumire, stergere | `/`, `/lists/:id` | `/api/lists` |
| Liste partajate: invitare si scoatere de membri | `/lists/:id` | `/api/lists/{id}/members` |
| Sarcini: adaugare, editare, bifare, stergere, filtrare dupa stare | `/lists/:id` | `/api/lists/{id}/tasks`, `/api/tasks/{id}` |
| Sarcini cu termen apropiat | `/` | `GET /api/tasks/upcoming` |
| Buget: venituri, cheltuieli, categorii, limite lunare, total lunar | `/budget` | `/api/transactions`, `/api/categories`, `GET /api/budget/summary` |
| Rezervari de resurse fara suprapuneri, administrare resurse (admin) | `/reservations` | `/api/resources`, `/api/reservations` |
| Statistici despre sarcini si cheltuieli | `/stats` | `GET /api/stats` |

Lista completa a endpoint-urilor, cu rolurile cerute, este in [data-model.md](docs/data-model.md).

## Tehnologii

- Frontend: React 19, Vite, React Router, Material UI (MUI)
- Backend: ASP.NET Core (.NET 10), API REST
- Persistenta: PostgreSQL, prin Entity Framework Core (Npgsql)
- Autentificare: JWT, parole cu hash BCrypt
- Teste: Vitest, Testing Library, xUnit
- Versionare: Git si GitHub

Motivele alegerii sunt in [implementation-plan.md](docs/implementation-plan.md).

## Cum pornesti aplicatia

Cerinte: Node.js 20 sau mai nou. Pentru backend: .NET SDK 10. Pentru PostgreSQL: Docker.

### 1. Frontend cu date simulate (fara backend)

```
cd frontend
npm install
npm run dev
```

Aplicatia se deschide la http://localhost:5173. Cererile catre API sunt rezolvate in browser, iar datele se pastreaza in `localStorage`. Butonul "Reseteaza datele demo" readuce datele la starea initiala.

### 2. Aplicatia completa: frontend, backend si PostgreSQL

1. Din radacina repository-ului, porneste baza de date:

   ```
   docker compose up -d
   ```

2. Porneste API-ul cu profilul `postgres`, care se conecteaza la baza din `docker-compose.yml`:

   ```
   cd backend/TaskNest.Api
   dotnet run --launch-profile postgres
   ```

   Tabelele se creeaza la prima pornire, iar datele de test din `SeedDemoData` se adauga o singura data. API-ul raspunde la http://localhost:5000, iar Swagger la http://localhost:5000/swagger.

3. In `frontend`, creeaza fisierul `.env.local` cu continutul `VITE_USE_MOCK=false`, apoi:

   ```
   npm install
   npm run dev
   ```

Datele raman in PostgreSQL si dupa oprirea API-ului. Pentru a le sterge: `docker compose down -v`.

### 3. Backend fara Docker

`dotnet run` (fara profilul `postgres`) foloseste o baza de date in memorie, populata cu aceleasi date de test. Datele se pierd la oprirea API-ului. Frontend-ul se leaga ca la pasul 2.

### Conturi de test

| Rol | E-mail | Parola |
|-----|--------|--------|
| Utilizator | ana@exemplu.ro | Parola123 |
| Utilizator | mihai@exemplu.ro | Parola123 |
| Utilizator | ioana@exemplu.ro | Parola123 |
| Administrator | admin@tasknest.local | Admin1234 |

Cheia JWT si parolele din `appsettings.Development.json` sunt doar pentru lucrul local. La publicare se seteaza altele, prin variabile de mediu.

### Teste

```
cd frontend
npm test
```

```
cd backend/TaskNest.Api.Tests
dotnet test
```

Scenariile de testare, datele de test si rezultatele sunt descrise in [testing.md](docs/testing.md).

## Structura

```
backend/
  TaskNest.Api/         API-ul ASP.NET Core
    Controllers/        rutele HTTP
    Services/           logica aplicatiei si regulile de acces
    Data/               AppDbContext si datele initiale
    Models/             entitatile salvate in baza de date
    Dtos/               formatul cererilor si al raspunsurilor, cu validarile
  TaskNest.Api.Tests/   testele unitare ale serviciilor (xUnit)
frontend/
  src/pages/            cate un fisier pentru fiecare ecran
  src/components/       componente refolosite
  src/api.js            cererile catre backend
  src/mock/             serverul simulat si datele de test
  tests/                testele frontend (Vitest)
docs/                   documentatia
docker-compose.yml      PostgreSQL pentru lucrul local
```

## Documentatie

- [Cerinte functionale si nefunctionale](docs/requirements.md)
- [Scenarii de utilizare](docs/use-cases.md)
- [Wireframe-uri](docs/wireframes/README.md)
- [Arhitectura aplicatiei](docs/architecture.md)
- [Modelul de date, persistenta si endpoint-uri](docs/data-model.md)
- [Testare](docs/testing.md)
- [Plan de implementare](docs/implementation-plan.md)

## Echipa

| Membru | Contributie |
|--------|-------------|
| Flavius Fetitoiu | Frontend React si MUI, interfata responsive, accesibilitate, legarea de API, modul demo cu date simulate, testele frontend |
| Victor Florea | Backend ASP.NET Core, autentificare JWT, modelul de date si accesul la PostgreSQL, validari, docker-compose, testele backend |

Documentatia din `docs/` este facuta impreuna. Istoricul commit-urilor arata contributia fiecaruia.
