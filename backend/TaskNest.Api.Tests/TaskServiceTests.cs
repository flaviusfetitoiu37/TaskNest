using Microsoft.EntityFrameworkCore;
using TaskNest.Api.Dtos;

namespace TaskNest.Api.Tests;

public class TaskServiceTests
{
    [Fact]
    public async Task Add_trims_the_title_and_stores_the_author()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var list = await app.AddListAsync("Facultate", ana);

        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("  Trimite tema  ", "   ", new DateOnly(2026, 12, 20)), ana.Id);

        var task = await app.Db.Tasks.SingleAsync();
        Assert.Equal("Trimite tema", task.Title);
        Assert.Null(task.Description);
        Assert.Equal(new DateOnly(2026, 12, 20), task.DueDate);
        Assert.Equal(ana.Id, task.CreatedById);
        Assert.False(task.IsDone);
    }

    [Fact]
    public async Task Members_can_add_tasks_but_strangers_cannot()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var ioana = await app.AddUserAsync("Ioana");
        var list = await app.AddListAsync("Cumparaturi", ana, mihai);

        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("Lapte", null, null), mihai.Id);

        await Assertions.ThrowsApiAsync(
            () => app.Tasks.AddAsync(list.Id, new SaveTaskRequest("Paine", null, null), ioana.Id), 403);
        await Assertions.ThrowsApiAsync(
            () => app.Tasks.AddAsync(9999, new SaveTaskRequest("Paine", null, null), ana.Id), 404);
        Assert.Equal(1, await app.Db.Tasks.CountAsync());
    }

    [Fact]
    public async Task GetTasks_puts_open_tasks_before_done_ones_and_shows_the_author()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var list = await app.AddListAsync("Facultate", ana);
        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("Prima", null, null), ana.Id);
        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("A doua", null, null), ana.Id);
        var first = await app.Db.Tasks.SingleAsync(t => t.Title == "Prima");
        await app.Tasks.UpdateAsync(first.Id, new SaveTaskRequest("Prima", null, null, true), ana.Id);

        var tasks = await app.Tasks.GetTasksAsync(list.Id, ana.Id);

        Assert.Equal(new[] { "A doua", "Prima" }, tasks.Select(t => t.Title));
        Assert.All(tasks, t => Assert.Equal("Ana", t.CreatedByName));
    }

    [Fact]
    public async Task Update_sets_and_clears_the_completion_time()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var list = await app.AddListAsync("Facultate", ana);
        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("Tema", null, null), ana.Id);
        var task = await app.Db.Tasks.SingleAsync();

        await app.Tasks.UpdateAsync(task.Id, new SaveTaskRequest("Tema noua", "Detalii", null, true), ana.Id);
        Assert.True(task.IsDone);
        Assert.NotNull(task.CompletedAt);
        Assert.Equal("Tema noua", task.Title);
        Assert.Equal("Detalii", task.Description);

        await app.Tasks.UpdateAsync(task.Id, new SaveTaskRequest("Tema noua", "Detalii", null, false), ana.Id);
        Assert.False(task.IsDone);
        Assert.Null(task.CompletedAt);
    }

    [Fact]
    public async Task Update_and_delete_check_access_and_existence()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var ioana = await app.AddUserAsync("Ioana");
        var list = await app.AddListAsync("Facultate", ana);
        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("Tema", null, null), ana.Id);
        var task = await app.Db.Tasks.SingleAsync();

        await Assertions.ThrowsApiAsync(
            () => app.Tasks.UpdateAsync(task.Id, new SaveTaskRequest("X", null, null), ioana.Id), 403);
        await Assertions.ThrowsApiAsync(() => app.Tasks.DeleteAsync(task.Id, ioana.Id), 403);
        await Assertions.ThrowsApiAsync(() => app.Tasks.DeleteAsync(9999, ana.Id), 404);

        await app.Tasks.DeleteAsync(task.Id, ana.Id);
        Assert.Empty(await app.Db.Tasks.ToListAsync());
    }

    [Fact]
    public async Task Upcoming_returns_open_tasks_due_within_a_week_ordered_by_date()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var list = await app.AddListAsync("Facultate", ana);
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("Peste 5 zile", null, today.AddDays(5)), ana.Id);
        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("Maine", null, today.AddDays(1)), ana.Id);
        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("Peste o luna", null, today.AddDays(30)), ana.Id);
        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("Fara termen", null, null), ana.Id);
        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("Facuta", null, today.AddDays(2)), ana.Id);
        var done = await app.Db.Tasks.SingleAsync(t => t.Title == "Facuta");
        await app.Tasks.UpdateAsync(done.Id, new SaveTaskRequest("Facuta", null, today.AddDays(2), true), ana.Id);

        var upcoming = await app.Tasks.GetUpcomingAsync(ana.Id);

        Assert.Equal(new[] { "Maine", "Peste 5 zile" }, upcoming.Select(t => t.Title));
        Assert.All(upcoming, t => Assert.Equal("Facultate", t.ListName));
    }

    [Fact]
    public async Task Upcoming_is_limited_to_five_tasks()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var list = await app.AddListAsync("Facultate", ana);
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        for (var day = 1; day <= 7; day++)
        {
            await app.Tasks.AddAsync(list.Id, new SaveTaskRequest($"Sarcina {day}", null, today.AddDays(day % 7)), ana.Id);
        }

        var upcoming = await app.Tasks.GetUpcomingAsync(ana.Id);

        Assert.Equal(5, upcoming.Count);
    }

    [Fact]
    public async Task Upcoming_does_not_include_tasks_from_lists_the_user_cannot_access()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var ioana = await app.AddUserAsync("Ioana");
        var list = await app.AddListAsync("Facultate", ana);
        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("Tema", null, DateOnly.FromDateTime(DateTime.UtcNow)), ana.Id);

        Assert.Single(await app.Tasks.GetUpcomingAsync(ana.Id));
        Assert.Empty(await app.Tasks.GetUpcomingAsync(ioana.Id));
    }
}
