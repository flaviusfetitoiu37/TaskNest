using Microsoft.EntityFrameworkCore;
using TaskNest.Api.Dtos;
using TaskNest.Api.Models;

namespace TaskNest.Api.Tests;

public class ReservationServiceTests
{
    private static readonly DateTimeOffset Start = DateTimeOffset.UtcNow.AddHours(48);

    private static CreateReservationRequest Request(int resourceId, int fromHour, int toHour) =>
        new(resourceId, Start.AddHours(fromHour), Start.AddHours(toHour));

    [Fact]
    public async Task Create_saves_the_reservation_in_utc()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var washer = await app.AddResourceAsync();

        await app.Reservations.CreateAsync(Request(washer.Id, 0, 2), ana.Id);

        var reservation = await app.Db.Reservations.SingleAsync();
        Assert.Equal(Start.UtcDateTime, reservation.StartTime);
        Assert.Equal(Start.UtcDateTime.AddHours(2), reservation.EndTime);
        Assert.Equal(ana.Id, reservation.UserId);
    }

    [Fact]
    public async Task Create_rejects_overlapping_intervals()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var washer = await app.AddResourceAsync();
        await app.Reservations.CreateAsync(Request(washer.Id, 0, 4), ana.Id);

        foreach (var (from, to) in new[] { (0, 4), (1, 3), (-1, 1), (3, 5), (-1, 5) })
        {
            var exception = await Assertions.ThrowsApiAsync(
                () => app.Reservations.CreateAsync(Request(washer.Id, from, to), mihai.Id), 409);
            Assert.Equal("Intervalul se suprapune cu o alta rezervare.", exception.Message);
        }

        Assert.Equal(1, await app.Db.Reservations.CountAsync());
    }

    [Fact]
    public async Task Create_accepts_adjacent_intervals_and_other_resources()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var washer = await app.AddResourceAsync();
        var dryer = await app.AddResourceAsync("Uscator de rufe");
        await app.Reservations.CreateAsync(Request(washer.Id, 0, 2), ana.Id);

        await app.Reservations.CreateAsync(Request(washer.Id, 2, 3), ana.Id);
        await app.Reservations.CreateAsync(Request(washer.Id, -1, 0), ana.Id);
        await app.Reservations.CreateAsync(Request(dryer.Id, 0, 2), ana.Id);

        Assert.Equal(4, await app.Db.Reservations.CountAsync());
    }

    [Fact]
    public async Task Create_rejects_invalid_intervals()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var washer = await app.AddResourceAsync();

        var reversed = await Assertions.ThrowsApiAsync(
            () => app.Reservations.CreateAsync(Request(washer.Id, 3, 1), ana.Id), 400);
        Assert.Equal("Ora de sfarsit trebuie sa fie dupa ora de inceput.", reversed.Message);

        var empty = await Assertions.ThrowsApiAsync(
            () => app.Reservations.CreateAsync(Request(washer.Id, 1, 1), ana.Id), 400);
        Assert.Equal("Ora de sfarsit trebuie sa fie dupa ora de inceput.", empty.Message);

        var past = await Assertions.ThrowsApiAsync(
            () => app.Reservations.CreateAsync(Request(washer.Id, -100, -99), ana.Id), 400);
        Assert.Equal("Nu poti rezerva un interval din trecut.", past.Message);

        var tooLong = await Assertions.ThrowsApiAsync(
            () => app.Reservations.CreateAsync(Request(washer.Id, 0, 25), ana.Id), 400);
        Assert.Equal("O rezervare poate dura cel mult 24 de ore.", tooLong.Message);

        Assert.Empty(await app.Db.Reservations.ToListAsync());
    }

    [Fact]
    public async Task Create_accepts_exactly_24_hours()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var washer = await app.AddResourceAsync();

        await app.Reservations.CreateAsync(Request(washer.Id, 0, 24), ana.Id);

        Assert.Equal(1, await app.Db.Reservations.CountAsync());
    }

    [Fact]
    public async Task Create_rejects_a_missing_or_inactive_resource()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var parking = await app.AddResourceAsync("Loc de parcare", isActive: false);

        await Assertions.ThrowsApiAsync(() => app.Reservations.CreateAsync(Request(9999, 0, 1), ana.Id), 404);
        await Assertions.ThrowsApiAsync(() => app.Reservations.CreateAsync(Request(parking.Id, 0, 1), ana.Id), 404);
    }

    [Fact]
    public async Task Delete_is_allowed_for_the_author_and_the_admin_only()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var washer = await app.AddResourceAsync();
        await app.Reservations.CreateAsync(Request(washer.Id, 0, 1), ana.Id);
        await app.Reservations.CreateAsync(Request(washer.Id, 1, 2), ana.Id);
        var reservations = await app.Db.Reservations.OrderBy(r => r.StartTime).ToListAsync();

        var denied = await Assertions.ThrowsApiAsync(
            () => app.Reservations.DeleteAsync(reservations[0].Id, mihai.Id, isAdmin: false), 403);
        Assert.Equal("Poti anula doar rezervarile tale.", denied.Message);

        await app.Reservations.DeleteAsync(reservations[0].Id, ana.Id, isAdmin: false);
        await app.Reservations.DeleteAsync(reservations[1].Id, mihai.Id, isAdmin: true);
        await Assertions.ThrowsApiAsync(() => app.Reservations.DeleteAsync(9999, ana.Id, isAdmin: false), 404);

        Assert.Empty(await app.Db.Reservations.ToListAsync());
    }

    [Fact]
    public async Task GetForResource_returns_reservations_touching_the_interval_and_marks_mine()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var washer = await app.AddResourceAsync();
        await app.Reservations.CreateAsync(Request(washer.Id, 0, 1), ana.Id);
        await app.Reservations.CreateAsync(Request(washer.Id, 10, 11), mihai.Id);

        var inside = await app.Reservations.GetForResourceAsync(washer.Id, Start.AddHours(-1), Start.AddHours(2), mihai.Id);
        var outside = await app.Reservations.GetForResourceAsync(washer.Id, Start.AddHours(20), Start.AddHours(21), mihai.Id);
        var adjacent = await app.Reservations.GetForResourceAsync(washer.Id, Start.AddHours(1), Start.AddHours(2), mihai.Id);

        var reservation = Assert.Single(inside);
        Assert.Equal("Ana", reservation.UserName);
        Assert.False(reservation.IsMine);
        Assert.Empty(outside);
        Assert.Empty(adjacent);
    }

    [Fact]
    public async Task GetMine_returns_only_the_future_reservations_of_the_user()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var washer = await app.AddResourceAsync();
        await app.Reservations.CreateAsync(Request(washer.Id, 0, 1), ana.Id);
        await app.Reservations.CreateAsync(Request(washer.Id, 5, 6), mihai.Id);
        app.Db.Reservations.Add(new Reservation
        {
            ResourceId = washer.Id,
            UserId = ana.Id,
            StartTime = DateTime.UtcNow.AddDays(-3),
            EndTime = DateTime.UtcNow.AddDays(-3).AddHours(1)
        });
        await app.Db.SaveChangesAsync();

        var mine = await app.Reservations.GetMineAsync(ana.Id);

        var reservation = Assert.Single(mine);
        Assert.True(reservation.IsMine);
    }

    [Fact]
    public async Task Resources_can_be_added_updated_and_hidden_when_inactive()
    {
        using var app = new TestApp();

        await app.Reservations.AddResourceAsync(new SaveResourceRequest("  Biciclete  ", "   ", true));
        var bikes = await app.Db.Resources.SingleAsync();
        Assert.Equal("Biciclete", bikes.Name);
        Assert.Null(bikes.Description);

        await app.Reservations.UpdateResourceAsync(bikes.Id, new SaveResourceRequest("Biciclete", "In curte", false));

        Assert.Empty(await app.Reservations.GetResourcesAsync(includeInactive: false));
        var all = await app.Reservations.GetResourcesAsync(includeInactive: true);
        Assert.Equal("In curte", Assert.Single(all).Description);
        await Assertions.ThrowsApiAsync(
            () => app.Reservations.UpdateResourceAsync(9999, new SaveResourceRequest("X", null, true)), 404);
    }
}
