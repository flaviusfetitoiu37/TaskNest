using Microsoft.EntityFrameworkCore;
using TaskNest.Api.Data;
using TaskNest.Api.Dtos;
using TaskNest.Api.Models;

namespace TaskNest.Api.Tests;

public class StatsServiceTests
{
    [Fact]
    public async Task Stats_count_accessible_tasks_and_group_completions_in_five_weeks()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var ioana = await app.AddUserAsync("Ioana");
        var list = await app.AddListAsync("Facultate", ana);
        var foreign = await app.AddListAsync("Ioana personal", ioana);
        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("Prima", null, null), ana.Id);
        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("A doua", null, null), ana.Id);
        await app.Tasks.AddAsync(foreign.Id, new SaveTaskRequest("Straina", null, null), ioana.Id);
        var first = await app.Db.Tasks.SingleAsync(t => t.Title == "Prima");
        await app.Tasks.UpdateAsync(first.Id, new SaveTaskRequest("Prima", null, null, true), ana.Id);

        var stats = await app.Stats.GetAsync(ana.Id);

        Assert.Equal(2, stats.TotalTasks);
        Assert.Equal(1, stats.DoneTasks);
        Assert.Equal(5, stats.Weeks.Count);
        Assert.Equal(1, stats.Weeks[^1].Done);
        Assert.Equal(0, stats.Weeks.Take(4).Sum(w => w.Done));
        Assert.All(stats.Weeks, week => Assert.Equal(DayOfWeek.Monday, week.WeekStart.DayOfWeek));
    }

    [Fact]
    public async Task Stats_ignore_completions_older_than_five_weeks()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var list = await app.AddListAsync("Facultate", ana);
        app.Db.Tasks.Add(new TaskItem
        {
            ListId = list.Id,
            CreatedById = ana.Id,
            Title = "Veche",
            IsDone = true,
            CompletedAt = DateTime.UtcNow.AddDays(-60)
        });
        await app.Db.SaveChangesAsync();

        var stats = await app.Stats.GetAsync(ana.Id);

        Assert.Equal(1, stats.DoneTasks);
        Assert.Equal(0, stats.Weeks.Sum(w => w.Done));
    }
}

public class DbSeederTests
{
    [Fact]
    public async Task SeedDemo_creates_the_demo_data_once()
    {
        using var app = new TestApp();

        await DbSeeder.SeedDemoAsync(app.Db, app.Auth);
        await DbSeeder.SeedDemoAsync(app.Db, app.Auth);

        Assert.Equal(3, await app.Db.Users.CountAsync());
        Assert.Equal(3, await app.Db.TaskLists.CountAsync());
        Assert.Equal(27, await app.Db.Tasks.CountAsync());
        Assert.Equal(11, await app.Db.Tasks.CountAsync(t => t.IsDone));
        Assert.Equal(20, await app.Db.Transactions.CountAsync());
        Assert.Equal(3, await app.Db.Resources.CountAsync());
        Assert.Equal(5, await app.Db.Reservations.CountAsync());
    }

    [Fact]
    public async Task SeedDemo_users_can_log_in_and_see_the_shared_lists()
    {
        using var app = new TestApp();
        await DbSeeder.SeedDemoAsync(app.Db, app.Auth);

        var login = await app.Auth.LoginAsync(new LoginRequest("ana@exemplu.ro", "Parola123"));
        var ana = await app.Db.Users.SingleAsync(u => u.Id == login.User.Id);
        var mihai = await app.Db.Users.SingleAsync(u => u.Email == "mihai@exemplu.ro");

        Assert.Equal(new[] { "Apartament", "Cumparaturi", "Facultate" }, (await app.Lists.GetListsAsync(ana.Id)).Select(l => l.Name));
        Assert.Equal(new[] { "Apartament", "Cumparaturi" }, (await app.Lists.GetListsAsync(mihai.Id)).Select(l => l.Name));
    }

    [Fact]
    public async Task SeedDemo_gives_the_first_user_a_balanced_current_month()
    {
        using var app = new TestApp();
        await DbSeeder.SeedDemoAsync(app.Db, app.Auth);
        var ana = await app.Db.Users.SingleAsync(u => u.Email == "ana@exemplu.ro");
        var month = DateTime.UtcNow.ToString("yyyy-MM");

        var summary = await app.Budget.GetSummaryAsync(month, ana.Id);

        Assert.Equal(2000m, summary.Income);
        Assert.Equal(1000m, summary.Expenses);
        Assert.Equal(500m, summary.ByCategory.Single(c => c.Name == "Mancare").MonthlyLimit);
    }

    [Fact]
    public async Task SeedAdmin_creates_the_admin_from_configuration_once()
    {
        using var app = new TestApp();

        await DbSeeder.SeedAdminAsync(app.Db, app.Auth, app.Configuration);
        await DbSeeder.SeedAdminAsync(app.Db, app.Auth, app.Configuration);

        var admin = await app.Db.Users.SingleAsync();
        Assert.Equal("admin@test.ro", admin.Email);
        Assert.Equal(UserRole.Admin, admin.Role);
        Assert.True(BCrypt.Net.BCrypt.Verify("Admin1234", admin.PasswordHash));
    }
}
