using Microsoft.EntityFrameworkCore;
using TaskNest.Api.Dtos;
using TaskNest.Api.Models;
using TaskNest.Api.Services;

namespace TaskNest.Api.Tests;

public class AuthServiceTests
{
    [Fact]
    public async Task Register_creates_user_with_hashed_password_and_default_categories()
    {
        using var app = new TestApp();

        var response = await app.Auth.RegisterAsync(new RegisterRequest("  Ana  ", "ANA@Exemplu.ro", "parola1234"));

        var user = await app.Db.Users.SingleAsync();
        Assert.Equal("Ana", user.Name);
        Assert.Equal("ana@exemplu.ro", user.Email);
        Assert.NotEqual("parola1234", user.PasswordHash);
        Assert.True(BCrypt.Net.BCrypt.Verify("parola1234", user.PasswordHash));
        Assert.Equal(UserRole.User, user.Role);
        Assert.Equal(response.User.Id, user.Id);

        var categories = await app.Db.Categories.Where(c => c.UserId == user.Id).Select(c => c.Name).ToListAsync();
        Assert.Equal(Category.DefaultNames.OrderBy(n => n), categories.OrderBy(n => n));
    }

    [Fact]
    public async Task Register_returns_a_jwt()
    {
        using var app = new TestApp();

        var response = await app.Auth.RegisterAsync(new RegisterRequest("Ana", "ana@exemplu.ro", "parola1234"));

        Assert.Equal(3, response.Token.Split('.').Length);
        Assert.Equal("User", response.User.Role);
    }

    [Fact]
    public async Task Register_rejects_an_existing_email_regardless_of_case()
    {
        using var app = new TestApp();
        await app.Auth.RegisterAsync(new RegisterRequest("Ana", "ana@exemplu.ro", "parola1234"));

        var exception = await Assertions.ThrowsApiAsync(
            () => app.Auth.RegisterAsync(new RegisterRequest("Alta Ana", " ANA@exemplu.ro ", "parola1234")),
            409);

        Assert.Equal("Exista deja un cont cu acest e-mail.", exception.Message);
        Assert.Equal(1, await app.Db.Users.CountAsync());
    }

    [Fact]
    public async Task Login_succeeds_with_the_right_password()
    {
        using var app = new TestApp();
        await app.Auth.RegisterAsync(new RegisterRequest("Ana", "ana@exemplu.ro", "parola1234"));

        var response = await app.Auth.LoginAsync(new LoginRequest("Ana@Exemplu.ro", "parola1234"));

        Assert.Equal("ana@exemplu.ro", response.User.Email);
        Assert.False(string.IsNullOrEmpty(response.Token));
    }

    [Theory]
    [InlineData("ana@exemplu.ro", "gresita123")]
    [InlineData("nimeni@exemplu.ro", "parola1234")]
    public async Task Login_rejects_wrong_credentials_with_the_same_message(string email, string password)
    {
        using var app = new TestApp();
        await app.Auth.RegisterAsync(new RegisterRequest("Ana", "ana@exemplu.ro", "parola1234"));

        var exception = await Assertions.ThrowsApiAsync(
            () => app.Auth.LoginAsync(new LoginRequest(email, password)),
            401);

        Assert.Equal("E-mail sau parola gresita.", exception.Message);
    }

    [Fact]
    public void NormalizeEmail_trims_and_lowercases()
    {
        Assert.Equal("ana@exemplu.ro", AuthService.NormalizeEmail("  Ana@Exemplu.RO "));
    }
}
