using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TaskNest.Api.Dtos;
using TaskNest.Api.Models;
using TaskNest.Api.Services;

namespace TaskNest.Api.Controllers;

[Route("api/resources")]
public class ResourcesController(ReservationService reservations) : ApiControllerBase
{
    [HttpGet]
    public Task<List<ResourceDto>> GetResources() =>
        reservations.GetResourcesAsync(includeInactive: IsAdmin);

    [HttpPost]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public async Task<IActionResult> Add(SaveResourceRequest request)
    {
        await reservations.AddResourceAsync(request);
        return NoContent();
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = nameof(UserRole.Admin))]
    public async Task<IActionResult> Update(int id, SaveResourceRequest request)
    {
        await reservations.UpdateResourceAsync(id, request);
        return NoContent();
    }

    [HttpGet("{id:int}/reservations")]
    public Task<List<ReservationDto>> GetReservations(
        int id, [FromQuery] DateTimeOffset start, [FromQuery] DateTimeOffset end) =>
        reservations.GetForResourceAsync(id, start, end, UserId);
}

[Route("api/reservations")]
public class ReservationsController(ReservationService reservations) : ApiControllerBase
{
    [HttpGet("mine")]
    public Task<List<ReservationDto>> GetMine() => reservations.GetMineAsync(UserId);

    [HttpPost]
    public async Task<IActionResult> Create(CreateReservationRequest request)
    {
        await reservations.CreateAsync(request, UserId);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        await reservations.DeleteAsync(id, UserId, IsAdmin);
        return NoContent();
    }
}
