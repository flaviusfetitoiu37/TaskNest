# Model de date si endpoint-uri

## Diagrama

```mermaid
erDiagram
    USERS ||--o{ TASK_LISTS : detine
    USERS ||--o{ LIST_MEMBERS : participa
    TASK_LISTS ||--o{ LIST_MEMBERS : are
    TASK_LISTS ||--o{ TASKS : contine
    USERS ||--o{ TASKS : creeaza
    USERS ||--o{ CATEGORIES : are
    USERS ||--o{ TRANSACTIONS : inregistreaza
    CATEGORIES ||--o{ TRANSACTIONS : clasifica
    RESOURCES ||--o{ RESERVATIONS : are
    USERS ||--o{ RESERVATIONS : face
```

## Entitati

Tabelele si coloanele din PostgreSQL au nume in snake_case (`task_lists`, `owner_id`), generate din clasele din `backend/TaskNest.Api/Models/`.

| Tabel | Coloane | Note |
|-------|---------|------|
| `users` | `id` (PK), `name` (100), `email` (200, unic), `password_hash`, `role` (`User` sau `Admin`), `created_at` | Parola se salveaza ca hash BCrypt |
| `task_lists` | `id` (PK), `name` (100), `owner_id` (FK la `users`), `created_at` | |
| `list_members` | `list_id` (FK la `task_lists`), `user_id` (FK la `users`), `joined_at` | Cheia primara este formata din `list_id` si `user_id`. Proprietarul listei nu apare aici, el este in `task_lists.owner_id`. |
| `tasks` | `id` (PK), `list_id` (FK), `created_by_id` (FK la `users`), `title` (200), `description` (1000, optional), `due_date` (optional), `is_done`, `completed_at` (optional), `created_at` | |
| `categories` | `id` (PK), `user_id` (FK), `name` (50), `monthly_limit` (numeric 12,2, optional) | Fiecare cont nou primeste categoriile Salariu, Mancare, Transport, Facturi, Altele |
| `transactions` | `id` (PK), `user_id` (FK), `category_id` (FK), `type` (`Income` sau `Expense`), `amount` (numeric 12,2), `date`, `note` (200, optional) | |
| `resources` | `id` (PK), `name` (100), `description` (300, optional), `is_active` | |
| `reservations` | `id` (PK), `resource_id` (FK), `user_id` (FK), `start_time`, `end_time` | Momentele se pastreaza in UTC |

## Relatii

- Un utilizator are mai multe liste, iar o lista are mai multi membri (many-to-many, prin `list_members`).
- O lista contine mai multe sarcini.
- Un utilizator are mai multe categorii si mai multe tranzactii, fiecare tranzactie cu o categorie.
- O resursa are mai multe rezervari, iar fiecare rezervare apartine unui utilizator.

La stergerea unui utilizator, a unei liste sau a unei resurse se sterg in cascada datele care depind de ele. O categorie care are tranzactii nu poate fi stearsa (`ON DELETE RESTRICT`); API-ul nu expune stergerea categoriilor.

## Constrangeri si validari

Definite in baza de date:

- `users.email` este unic
- `(categories.user_id, categories.name)` este unic: numele unei categorii este unic pentru un utilizator
- lungimile maxime ale coloanelor de text, din tabelul de mai sus
- indecsi pentru `(transactions.user_id, transactions.date)` si `(reservations.resource_id, reservations.start_time)`

Verificate in API (DTO-uri si servicii):

| Regula | Mesaj la incalcare | Cod |
|--------|--------------------|-----|
| Numele, e-mailul si parola sunt obligatorii; e-mailul are format valid | "Numele este obligatoriu.", "E-mailul nu este valid." | 400 |
| Parola are intre 8 si 72 de caractere | "Parola trebuie sa aiba cel putin 8 caractere." | 400 |
| `amount` este mai mare ca 0 | "Suma trebuie sa fie mai mare ca 0." | 400 |
| Categoria tranzactiei exista si apartine utilizatorului | "Alege o categorie." | 400 |
| `monthly_limit`, daca exista, este mai mare ca 0 | "Limita trebuie sa fie mai mare ca 0." | 400 |
| Luna are forma `AAAA-LL` | "Luna trebuie sa fie de forma AAAA-LL." | 400 |
| `end_time` este dupa `start_time` | "Ora de sfarsit trebuie sa fie dupa ora de inceput." | 400 |
| Intervalul rezervarii nu este in trecut | "Nu poti rezerva un interval din trecut." | 400 |
| O rezervare dureaza cel mult 24 de ore | "O rezervare poate dura cel mult 24 de ore." | 400 |
| Rezervarile aceleiasi resurse nu se suprapun | "Intervalul se suprapune cu o alta rezervare." | 409 |
| E-mailul unui cont nou nu exista deja | "Exista deja un cont cu acest e-mail." | 409 |
| Numele unei categorii nu se repeta pentru acelasi utilizator | "Ai deja o categorie cu acest nume." | 409 |

Verificarea suprapunerii rezervarilor se face in `ReservationService`. Nu exista o constrangere de excludere in PostgreSQL, deci doua cereri simultane pe acelasi interval ar putea trece amandoua.

## Persistenta

Datele sunt salvate prin Entity Framework Core, prin `AppDbContext`. Fiecare operatie a unui serviciu se termina cu `SaveChangesAsync`, care ruleaza intr-o singura tranzactie SQL.

| Mod | Cum se porneste | Unde stau datele |
|-----|-----------------|------------------|
| PostgreSQL | `docker compose up -d`, apoi `dotnet run --launch-profile postgres` | Volumul Docker `tasknest-data`; supravietuiesc opririi API-ului si a containerului |
| Baza in memorie | `dotnet run`, fara `ConnectionStrings:Default` | Memoria procesului, se pierd la oprire |
| Frontend simulat | `npm run dev`, cu `VITE_USE_MOCK` lipsa sau `true` | `localStorage`, cheile `tasknest.mock-db` si `tasknest.session` |

Alegerea intre PostgreSQL si baza in memorie se face in `Program.cs`, dupa prezenta lui `ConnectionStrings:Default`. Profilul `postgres` din `Properties/launchSettings.json` il seteaza prin variabila de mediu `ConnectionStrings__Default`, cu valorile din `docker-compose.yml`.

Schema bazei de date:

- La pornire, API-ul aplica migrarile din repository daca exista.
- Cat timp nu exista nicio migrare, tabelele se creeaza direct din model (`EnsureCreatedAsync`).
- Dupa ce se adauga prima migrare cu `dotnet ef migrations add InitialCreate`, trebuie sters volumul bazei existente (`docker compose down -v`), pentru ca migrarea sa porneasca de la o baza goala.

Date initiale:

- Contul de administrator se creeaza din sectiunea `Admin` a configurarii, daca nu exista.
- Daca `SeedDemoData` este `true` (valoarea din `appsettings.Development.json`), se adauga o singura data trei utilizatori de test, liste, sarcini, tranzactii, resurse si rezervari. Conturile sunt in [README.md](../README.md#conturi-de-test).

Pentru a reface baza de date cu datele de test: `docker compose down -v`, apoi pornirea de la capat.

## Endpoint-uri

Toate raspunsurile sunt JSON. Erorile au forma `{ "message": "..." }`. In afara de inregistrare si login, toate rutele cer token. Cererile `POST`, `PUT` si `DELETE` intorc `204 No Content`, cu exceptia inregistrarii, a autentificarii si a crearii unei liste, care intorc datele create.

| Metoda | Ruta | Ce face | Cine are acces |
|--------|------|---------|----------------|
| POST | `/api/auth/register` | Creeaza cont, intoarce token si utilizatorul | Oricine |
| POST | `/api/auth/login` | Autentificare, intoarce token si utilizatorul | Oricine |
| GET | `/api/lists` | Listele utilizatorului (proprii si partajate) | Autentificat |
| POST | `/api/lists` | Creeaza lista | Autentificat |
| GET | `/api/lists/{id}` | Numele listei si membrii ei | Membru |
| PUT | `/api/lists/{id}` | Redenumeste lista | Proprietar |
| DELETE | `/api/lists/{id}` | Sterge lista | Proprietar |
| POST | `/api/lists/{id}/members` | Invita un membru dupa e-mail | Proprietar |
| DELETE | `/api/lists/{id}/members/{memberId}` | Scoate un membru | Proprietar |
| GET | `/api/lists/{id}/tasks` | Sarcinile unei liste | Membru |
| POST | `/api/lists/{id}/tasks` | Adauga o sarcina | Membru |
| PUT | `/api/tasks/{id}` | Editeaza sau bifeaza o sarcina | Membru |
| DELETE | `/api/tasks/{id}` | Sterge o sarcina | Membru |
| GET | `/api/tasks/upcoming` | Sarcinile nefacute cu termen in urmatoarele 7 zile | Autentificat |
| GET | `/api/categories` | Categoriile utilizatorului | Autentificat |
| POST | `/api/categories` | Adauga o categorie | Autentificat |
| PUT | `/api/categories/{id}` | Schimba numele sau limita lunara | Autentificat |
| GET | `/api/transactions?month=YYYY-MM` | Tranzactiile unei luni | Autentificat |
| POST | `/api/transactions` | Adauga o tranzactie | Autentificat |
| DELETE | `/api/transactions/{id}` | Sterge o tranzactie | Autentificat |
| GET | `/api/budget/summary?month=YYYY-MM` | Venituri, cheltuieli, disponibil, pe categorii | Autentificat |
| GET | `/api/resources` | Lista resurselor | Autentificat |
| POST | `/api/resources` | Adauga o resursa | Admin |
| PUT | `/api/resources/{id}` | Modifica, activeaza sau dezactiveaza o resursa | Admin |
| GET | `/api/resources/{id}/reservations?start=&end=` | Rezervarile unei resurse dintr-un interval | Autentificat |
| GET | `/api/reservations/mine` | Rezervarile viitoare ale utilizatorului | Autentificat |
| POST | `/api/reservations` | Creeaza rezervare (409 daca se suprapune) | Autentificat |
| DELETE | `/api/reservations/{id}` | Anuleaza rezervarea | Autorul sau Admin |
| GET | `/api/stats` | Sarcini in total, finalizate si pe saptamani | Autentificat |

Prin "Membru" se intelege proprietarul listei sau un utilizator invitat in ea.

Datele calendaristice (termen, data tranzactiei) au forma `AAAA-LL-ZZ`. Orele rezervarilor se trimit si se pastreaza in UTC, in format ISO 8601, iar interfata le afiseaza in ora locala.
