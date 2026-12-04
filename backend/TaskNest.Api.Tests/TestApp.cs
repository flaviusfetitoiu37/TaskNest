using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using TaskNest.Api.Data;
using TaskNest.Api.Models;
using TaskNest.Api.Services;

namespace TaskNest.Api.Tests;

public sealed class TestApp : IDisposable
{
    public TestApp()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        Db = new AppDbContext(options);

        Configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"] = "cheie-de-test-suficient-de-lunga-pentru-hmac-sha256-0123456789",
                ["Admin:Name"] = "Administrator",
                ["Admin:Email"] = "Admin@Test.ro",
                ["Admin:Password"] = "Admin1234"
            })
            .Build();

        Auth = new AuthService(Db, Configuration);
        Lists = new ListService(Db);
        Tasks = new TaskService(Db, Lists);
        Budget = new BudgetService(Db);
        Reservations = new ReservationService(Db);
        Stats = new StatsService(Lists);
    }

    public AppDbContext Db { get; }
    public IConfiguration Configuration { get; }
    public AuthService Auth { get; }
    public ListService Lists { get; }
    public TaskService Tasks { get; }
    public BudgetService Budget { get; }
    public ReservationService Reservations { get; }
    public StatsService Stats { get; }

    public async Task<User> AddUserAsync(string name, UserRole role = UserRole.User)
    {
        var user = Auth.CreateUser(name, $"{name.ToLowerInvariant()}@test.ro", "Parola123", role);
        await Db.SaveChangesAsync();
        return user;
    }

    public async Task<TaskList> AddListAsync(string name, User owner, params User[] members)
    {
        var list = new TaskList
        {
            Name = name,
            OwnerId = owner.Id,
            Members = members.Select(member => new ListMember { UserId = member.Id }).ToList()
        };

        Db.TaskLists.Add(list);
        await Db.SaveChangesAsync();
        return list;
    }

    public async Task<Resource> AddResourceAsync(string name = "Masina de spalat", bool isActive = true)
    {
        var resource = new Resource { Name = name, IsActive = isActive };
        Db.Resources.Add(resource);
        await Db.SaveChangesAsync();
        return resource;
    }

    public Task<Category> CategoryAsync(User user, string name) =>
        Db.Categories.SingleAsync(c => c.UserId == user.Id && c.Name == name);

    public void Dispose() => Db.Dispose();
}

public static class Assertions
{
    public static async Task<ApiException> ThrowsApiAsync(Func<Task> action, int statusCode)
    {
        var exception = await Assert.ThrowsAsync<ApiException>(action);
        Assert.Equal(statusCode, exception.StatusCode);
        return exception;
    }
}
