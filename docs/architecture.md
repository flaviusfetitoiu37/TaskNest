# Arhitectura aplicatiei

TaskNest are trei parti: aplicatia React din browser, un API REST in ASP.NET Core si o baza de date PostgreSQL. Pentru demonstratii, frontend-ul poate rula si singur, cu un server simulat in browser.

## Diagrama

```mermaid
flowchart LR
    U[Utilizator in browser] --> F[Frontend React + MUI]
    F -- "USE_MOCK = false: HTTP, JSON, JWT" --> A[API ASP.NET Core]
    F -- "USE_MOCK = true" --> M[Server simulat in browser]
    M --> L[(localStorage)]
    A --> C[Controllere]
    C --> S[Servicii: Auth, Lists, Tasks, Budget, Reservations, Stats]
    S --> R[AppDbContext: Entity Framework Core]
    R --> D[(PostgreSQL)]
    R -. fara Docker .-> I[(Baza in memorie)]
```

## Componente

| Componenta | Fisiere | Ce face |
|------------|---------|---------|
| Pagini | `frontend/src/pages/` | Cate un ecran: autentificare, inregistrare, liste, o lista, buget, rezervari, statistici |
| Componente comune | `frontend/src/components/` | Bara de navigare, campuri de formular, dialog de confirmare, randul unei sarcini, editorul de categorii |
| Client API | `frontend/src/api.js`, `auth.jsx` | Trimite cererile cu tokenul JWT, trateaza erorile si pastreaza sesiunea |
| Server simulat | `frontend/src/mock/` | Inlocuieste `fetch` si respecta aceleasi rute, validari si coduri de eroare ca API-ul real |
| Controllere | `backend/TaskNest.Api/Controllers/` | Primesc cererile HTTP, cer autentificare si apeleaza serviciile |
| Servicii | `backend/TaskNest.Api/Services/` | Logica aplicatiei: drepturile pe liste, calculul bugetului, verificarea suprapunerilor |
| Acces la date | `Data/AppDbContext.cs` | Maparea entitatilor pe tabele cu Entity Framework Core |
| PostgreSQL | `docker-compose.yml` | Stocheaza datele |

Rutele frontend-ului sunt `/login`, `/register`, `/`, `/lists/:listId`, `/budget`, `/reservations` si `/stats`. Paginile din afara de login si inregistrare sunt accesibile doar autentificat, iar un utilizator deja autentificat este trimis de la login la pagina principala.

## Cum comunica

1. La autentificare, API-ul intoarce un token JWT (valabil 7 zile) si datele utilizatorului.
2. React pastreaza sesiunea in `localStorage` si trimite tokenul la fiecare cerere, in antetul `Authorization: Bearer <token>`.
3. API-ul verifica tokenul, iar serviciul controleaza dreptul de acces la resursa ceruta (de exemplu, daca utilizatorul este membru al listei).
4. Serviciul citeste sau modifica datele prin `AppDbContext`, iar rezultatul se intoarce ca JSON.
5. Daca API-ul raspunde cu 401, frontend-ul sterge sesiunea si duce utilizatorul la login.

## Flux complet: adaugarea unei cheltuieli

```mermaid
sequenceDiagram
    actor U as Utilizator
    participant P as BudgetPage
    participant A as api.js
    participant C as TransactionsController
    participant S as BudgetService
    participant D as PostgreSQL

    U->>P: Completeaza suma, categoria, data si apasa Salveaza
    P->>A: POST /api/transactions
    A->>C: Authorization: Bearer token, corp JSON
    C->>C: Valideaza corpul (suma mai mare ca 0, nota cel mult 200 caractere)
    C->>S: AddTransactionAsync(request, userId)
    S->>D: Verifica ca exista categoria utilizatorului
    S->>D: INSERT in transactions
    C-->>A: 204 No Content
    P->>A: GET /api/budget/summary si GET /api/transactions
    A->>C: Cereri cu aceeasi autentificare
    C->>S: GetSummaryAsync(month, userId)
    S->>D: Suma pe categorii si tip
    C-->>P: Venituri, cheltuieli, disponibil, pe categorii
    P-->>U: Totalurile lunii actualizate
```

Fluxul este acoperit de testul "totalurile lunii se actualizeaza la o cheltuiala noua" (vezi [testing.md](testing.md)) si poate fi urmarit manual in aplicatie cu backend-ul pornit.

## Validare si tratarea erorilor

Datele se valideaza in doua locuri: in browser (campuri obligatorii, lungimi maxime, parole identice) si pe server, care nu se bazeaza pe frontend.

| Situatie | Unde se detecteaza | Raspuns |
|----------|--------------------|---------|
| Camp lipsa, prea lung sau cu valoare in afara intervalului | Atribute de validare pe DTO-uri | 400, `{ "message": "<primul mesaj de eroare>" }` |
| Regula de business incalcata (luna invalida, interval de rezervare gresit) | Servicii | 400 |
| Lipsa tokenului sau token invalid | Middleware-ul JWT | 401 |
| E-mail sau parola gresita | `AuthService` | 401 |
| Lipsa dreptului de acces (lista la care nu esti membru, actiune rezervata proprietarului sau administratorului) | Servicii si atribute `[Authorize]` | 403 |
| Resursa inexistenta | Servicii | 404 |
| Conflict (e-mail existent, categorie duplicata, rezervare suprapusa, membru deja in lista) | Servicii | 409 |

Serviciile arunca `ApiException` cu codul HTTP potrivit, iar un middleware din `Program.cs` o transforma in raspuns JSON cu forma `{ "message": "..." }`. Frontend-ul afiseaza mesajul primit. Daca serverul nu raspunde, utilizatorul vede "Nu am putut contacta serverul".

## Persistenta

Aplicatia poate rula in trei moduri, descrise in [data-model.md](data-model.md#persistenta):

| Mod | Unde stau datele | Pastrare |
|-----|------------------|----------|
| Frontend simulat | `localStorage` din browser | Pana la resetarea din aplicatie sau golirea datelor site-ului |
| Backend cu baza in memorie | Memoria procesului | Pana la oprirea API-ului |
| Backend cu PostgreSQL | Volumul Docker `tasknest-data` | Permanent |

## Securitate

- Parolele se salveaza cu hash BCrypt, cu salt generat automat.
- Toate endpoint-urile, in afara de inregistrare si login, cer token valid.
- Accesul la o lista, la o sarcina sau la o tranzactie se verifica pe server, nu doar in interfata.
- Datele primite se valideaza in backend, indiferent de ce verifica frontend-ul.
- CORS permite doar adresa frontend-ului (`FrontendUrl`, implicit http://localhost:5173).
- Cheia JWT si parolele din `appsettings.Development.json` sunt doar pentru dezvoltare.

## Structura repository-ului

```
frontend/             aplicatia React si testele ei
backend/              API-ul ASP.NET Core si testele lui
docs/                 documentatia
docker-compose.yml    PostgreSQL pentru lucrul local
README.md
```
