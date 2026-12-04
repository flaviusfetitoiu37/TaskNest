using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TaskNest.Api.Dtos;
using TaskNest.Api.Services;

namespace TaskNest.Api.Controllers;

[AllowAnonymous]
[Route("api/auth")]
public class AuthController(AuthService auth) : ApiControllerBase
{
    [HttpPost("register")]
    public Task<AuthResponse> Register(RegisterRequest request) => auth.RegisterAsync(request);

    [HttpPost("login")]
    public Task<AuthResponse> Login(LoginRequest request) => auth.LoginAsync(request);
}
