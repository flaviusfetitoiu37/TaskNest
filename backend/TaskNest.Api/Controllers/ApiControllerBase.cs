using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TaskNest.Api.Models;

namespace TaskNest.Api.Controllers;

[ApiController]
[Authorize]
public abstract class ApiControllerBase : ControllerBase
{
    protected int UserId => int.Parse(User.FindFirst("sub")!.Value);

    protected bool IsAdmin => User.IsInRole(nameof(UserRole.Admin));
}
