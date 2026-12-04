using System.Security.Claims;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using TaskNest.Api.Data;
using TaskNest.Api.Dtos;
using TaskNest.Api.Models;

namespace TaskNest.Api.Services;

public class AuthService(AppDbContext db, IConfiguration configuration)
{
    private static readonly TimeSpan TokenLifetime = TimeSpan.FromDays(7);

    public async Task<AuthResponse> RegisterAsync(RegisterRequest request)
    {
        var email = NormalizeEmail(request.Email);

        if (await db.Users.AnyAsync(u => u.Email == email))
        {
            throw ApiException.Conflict("Exista deja un cont cu acest e-mail.");
        }

        var user = CreateUser(request.Name, email, request.Password, UserRole.User);
        await db.SaveChangesAsync();

        return ToResponse(user);
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request)
    {
        var email = NormalizeEmail(request.Email);
        var user = await db.Users.SingleOrDefaultAsync(u => u.Email == email);

        if (user is null || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        {
            throw ApiException.Unauthorized("E-mail sau parola gresita.");
        }

        return ToResponse(user);
    }

    public User CreateUser(string name, string email, string password, UserRole role)
    {
        var user = new User
        {
            Name = name.Trim(),
            Email = NormalizeEmail(email),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(password),
            Role = role
        };

        db.Users.Add(user);
        db.Categories.AddRange(Category.DefaultNames.Select(categoryName => new Category
        {
            Name = categoryName,
            User = user
        }));

        return user;
    }

    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    private AuthResponse ToResponse(User user)
    {
        var userDto = new UserDto(user.Id, user.Name, user.Email, user.Role.ToString());
        return new AuthResponse(CreateToken(user), userDto);
    }

    private string CreateToken(User user)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(configuration["Jwt:Key"]!));

        var claims = new List<Claim>
        {
            new("sub", user.Id.ToString()),
            new("name", user.Name),
            new("role", user.Role.ToString())
        };

        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Expires = DateTime.UtcNow.Add(TokenLifetime),
            SigningCredentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256)
        };

        return new JsonWebTokenHandler().CreateToken(descriptor);
    }
}
