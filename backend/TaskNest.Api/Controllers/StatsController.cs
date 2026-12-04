using Microsoft.AspNetCore.Mvc;
using TaskNest.Api.Dtos;
using TaskNest.Api.Services;

namespace TaskNest.Api.Controllers;

[Route("api/stats")]
public class StatsController(StatsService stats) : ApiControllerBase
{
    [HttpGet]
    public Task<StatsDto> Get() => stats.GetAsync(UserId);
}
