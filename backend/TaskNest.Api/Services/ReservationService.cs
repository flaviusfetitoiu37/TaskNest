using Microsoft.EntityFrameworkCore;
using TaskNest.Api.Data;
using TaskNest.Api.Dtos;
using TaskNest.Api.Models;

namespace TaskNest.Api.Services;

public class ReservationService(AppDbContext db)
{
    private static readonly TimeSpan MaxDuration = TimeSpan.FromHours(24);

    public async Task<List<ResourceDto>> GetResourcesAsync(bool includeInactive)
    {
        return await db.Resources
            .Where(r => includeInactive || r.IsActive)
            .OrderBy(r => r.Name)
            .Select(r => new ResourceDto(r.Id, r.Name, r.Description, r.IsActive))
            .ToListAsync();
    }

    public async Task AddResourceAsync(SaveResourceRequest request)
    {
        db.Resources.Add(new Resource
        {
            Name = request.Name.Trim(),
            Description = CleanText(request.Description),
            IsActive = request.IsActive
        });

        await db.SaveChangesAsync();
    }

    public async Task UpdateResourceAsync(int resourceId, SaveResourceRequest request)
    {
        var resource = await db.Resources.SingleOrDefaultAsync(r => r.Id == resourceId)
            ?? throw ApiException.NotFound("Resursa nu exista.");

        resource.Name = request.Name.Trim();
        resource.Description = CleanText(request.Description);
        resource.IsActive = request.IsActive;
        await db.SaveChangesAsync();
    }

    public async Task<List<ReservationDto>> GetForResourceAsync(
        int resourceId, DateTimeOffset start, DateTimeOffset end, int userId)
    {
        var startUtc = start.UtcDateTime;
        var endUtc = end.UtcDateTime;

        return await ToDtos(
                db.Reservations.Where(r =>
                    r.ResourceId == resourceId && r.StartTime < endUtc && r.EndTime > startUtc),
                userId)
            .ToListAsync();
    }

    public async Task<List<ReservationDto>> GetMineAsync(int userId)
    {
        var now = DateTime.UtcNow;

        return await ToDtos(
                db.Reservations.Where(r => r.UserId == userId && r.EndTime > now),
                userId)
            .ToListAsync();
    }

    public async Task CreateAsync(CreateReservationRequest request, int userId)
    {
        var start = request.StartTime.UtcDateTime;
        var end = request.EndTime.UtcDateTime;

        if (end <= start)
        {
            throw ApiException.BadRequest("Ora de sfarsit trebuie sa fie dupa ora de inceput.");
        }

        if (end <= DateTime.UtcNow)
        {
            throw ApiException.BadRequest("Nu poti rezerva un interval din trecut.");
        }

        if (end - start > MaxDuration)
        {
            throw ApiException.BadRequest("O rezervare poate dura cel mult 24 de ore.");
        }

        var resourceExists = await db.Resources.AnyAsync(r => r.Id == request.ResourceId && r.IsActive);
        if (!resourceExists)
        {
            throw ApiException.NotFound("Resursa nu exista sau nu mai este disponibila.");
        }

        var overlaps = await db.Reservations.AnyAsync(r =>
            r.ResourceId == request.ResourceId && r.StartTime < end && r.EndTime > start);

        if (overlaps)
        {
            throw ApiException.Conflict("Intervalul se suprapune cu o alta rezervare.");
        }

        db.Reservations.Add(new Reservation
        {
            ResourceId = request.ResourceId,
            UserId = userId,
            StartTime = start,
            EndTime = end
        });

        await db.SaveChangesAsync();
    }

    public async Task DeleteAsync(int reservationId, int userId, bool isAdmin)
    {
        var reservation = await db.Reservations.SingleOrDefaultAsync(r => r.Id == reservationId)
            ?? throw ApiException.NotFound("Rezervarea nu exista.");

        if (reservation.UserId != userId && !isAdmin)
        {
            throw ApiException.Forbidden("Poti anula doar rezervarile tale.");
        }

        db.Reservations.Remove(reservation);
        await db.SaveChangesAsync();
    }

    private static IQueryable<ReservationDto> ToDtos(IQueryable<Reservation> reservations, int userId)
    {
        return reservations
            .OrderBy(r => r.StartTime)
            .Select(r => new ReservationDto(
                r.Id,
                r.ResourceId,
                r.Resource.Name,
                r.User.Name,
                r.UserId == userId,
                r.StartTime,
                r.EndTime));
    }

    private static string? CleanText(string? text) =>
        string.IsNullOrWhiteSpace(text) ? null : text.Trim();
}
