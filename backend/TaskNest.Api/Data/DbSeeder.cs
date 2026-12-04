using Microsoft.EntityFrameworkCore;
using TaskNest.Api.Models;
using TaskNest.Api.Services;

namespace TaskNest.Api.Data;

public static class DbSeeder
{
    public static async Task SeedAdminAsync(AppDbContext db, AuthService auth, IConfiguration configuration)
    {
        var email = configuration["Admin:Email"];
        var password = configuration["Admin:Password"];

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            return;
        }

        var normalizedEmail = AuthService.NormalizeEmail(email);
        if (await db.Users.AnyAsync(u => u.Email == normalizedEmail))
        {
            return;
        }

        auth.CreateUser(configuration["Admin:Name"] ?? "Administrator", normalizedEmail, password, UserRole.Admin);
        await db.SaveChangesAsync();
    }

    public static async Task SeedDemoAsync(AppDbContext db, AuthService auth)
    {
        const string anaEmail = "ana@exemplu.ro";
        if (await db.Users.AnyAsync(u => u.Email == anaEmail))
        {
            return;
        }

        var ana = auth.CreateUser("Ana Popescu", anaEmail, "Parola123", UserRole.User);
        var mihai = auth.CreateUser("Mihai Ionescu", "mihai@exemplu.ro", "Parola123", UserRole.User);
        var ioana = auth.CreateUser("Ioana Marin", "ioana@exemplu.ro", "Parola123", UserRole.User);
        await db.SaveChangesAsync();

        var now = DateTime.UtcNow;
        var today = DateOnly.FromDateTime(now);

        TaskItem NewTask(User author, string title, int? dueInDays = null, int? doneDaysAgo = null, string? description = null) => new()
        {
            Title = title,
            Description = description,
            CreatedById = author.Id,
            DueDate = dueInDays is null ? null : today.AddDays(dueInDays.Value),
            IsDone = doneDaysAgo is not null,
            CompletedAt = doneDaysAgo is null ? null : now.AddDays(-doneDaysAgo.Value),
            CreatedAt = now.AddDays(-(doneDaysAgo ?? 0) - 1)
        };

        var college = new TaskList
        {
            Name = "Facultate",
            OwnerId = ana.Id,
            Tasks =
            [
                NewTask(ana, "Trimite tema TW", dueInDays: 1, description: "Arhiva cu proiectul si documentatia."),
                NewTask(ana, "Termina laboratorul de baze de date", dueInDays: 4),
                NewTask(ana, "Citeste capitolul despre UML"),
                NewTask(ana, "Pregateste prezentarea proiectului"),
                NewTask(ana, "Imprumuta cartea de la biblioteca"),
                NewTask(ana, "Actualizeaza CV-ul"),
                NewTask(ana, "Programeaza consultatia cu profesorul", dueInDays: 6),
                NewTask(ana, "Recapituleaza cursul de retele"),
                ..new[] { 2, 5, 8, 10, 13, 16, 19, 22, 26 }
                    .Select((daysAgo, index) => NewTask(ana, $"Sarcina finalizata {index + 1}", doneDaysAgo: daysAgo))
            ]
        };

        db.TaskLists.AddRange(
            new TaskList
            {
                Name = "Cumparaturi",
                OwnerId = ana.Id,
                Members = [new ListMember { UserId = mihai.Id }, new ListMember { UserId = ioana.Id }],
                Tasks =
                [
                    NewTask(mihai, "Lapte"),
                    NewTask(ana, "Paine"),
                    NewTask(ana, "Detergent", dueInDays: 3),
                    NewTask(ioana, "Cafea"),
                    NewTask(mihai, "Fructe"),
                    NewTask(ioana, "Oua", doneDaysAgo: 1)
                ]
            },
            new TaskList
            {
                Name = "Apartament",
                OwnerId = ana.Id,
                Members = [new ListMember { UserId = mihai.Id }],
                Tasks =
                [
                    NewTask(ana, "Plateste chiria", dueInDays: 3, description: "Transfer catre proprietar, pana pe 5."),
                    NewTask(mihai, "Repara robinetul de la baie", dueInDays: 10),
                    NewTask(ana, "Cumpara becuri pentru hol"),
                    NewTask(mihai, "Scoate gunoiul", doneDaysAgo: 3)
                ]
            },
            college);

        var categories = await db.Categories.Where(c => c.UserId == ana.Id).ToDictionaryAsync(c => c.Name);
        categories["Mancare"].MonthlyLimit = 500;
        categories["Transport"].MonthlyLimit = 200;

        (TransactionType Type, string Category, decimal Amount, int Day, string Note)[] monthly =
        [
            (TransactionType.Income, "Salariu", 2000, 1, "Salariu"),
            (TransactionType.Expense, "Mancare", 250, 3, "Cumparaturi saptamanale"),
            (TransactionType.Expense, "Mancare", 80, 8, "Pizza cu prietenii"),
            (TransactionType.Expense, "Mancare", 70, 14, "Cafea si desert"),
            (TransactionType.Expense, "Transport", 120, 2, "Abonament autobuz"),
            (TransactionType.Expense, "Transport", 130, 10, "Benzina"),
            (TransactionType.Expense, "Facturi", 120, 5, "Curent"),
            (TransactionType.Expense, "Facturi", 80, 6, "Internet"),
            (TransactionType.Expense, "Altele", 60, 9, "Cinema"),
            (TransactionType.Expense, "Altele", 90, 12, "Carte")
        ];

        foreach (var monthShift in new[] { 0, -1 })
        {
            var month = new DateOnly(today.Year, today.Month, 1).AddMonths(monthShift);
            var lastDay = monthShift == 0 ? today.Day : DateTime.DaysInMonth(month.Year, month.Month);

            foreach (var (type, category, amount, day, note) in monthly)
            {
                db.Transactions.Add(new Transaction
                {
                    UserId = ana.Id,
                    CategoryId = categories[category].Id,
                    Type = type,
                    Amount = amount,
                    Date = new DateOnly(month.Year, month.Month, Math.Min(day, lastDay)),
                    Note = note
                });
            }
        }

        var washer = new Resource { Name = "Masina de spalat", Description = "Baia de la etajul 1" };
        var dryer = new Resource { Name = "Uscator de rufe", Description = "Camera de langa baie" };
        db.Resources.AddRange(washer, dryer, new Resource { Name = "Loc de parcare", Description = "Locul 14, curtea interioara", IsActive = false });

        DateTime At(int dayShift, int hour) => now.Date.AddDays(dayShift).AddHours(hour);

        foreach (var (resource, user, dayShift, hour) in new[]
        {
            (washer, mihai, 1, 17),
            (washer, ioana, 1, 19),
            (washer, ana, 1, 20),
            (washer, ana, 2, 18),
            (dryer, ioana, 1, 10)
        })
        {
            db.Reservations.Add(new Reservation
            {
                Resource = resource,
                UserId = user.Id,
                StartTime = At(dayShift, hour),
                EndTime = At(dayShift, hour + 1)
            });
        }

        await db.SaveChangesAsync();
    }
}
