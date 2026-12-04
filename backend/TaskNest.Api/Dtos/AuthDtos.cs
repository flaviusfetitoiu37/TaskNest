using System.ComponentModel.DataAnnotations;

namespace TaskNest.Api.Dtos;

public record RegisterRequest(
    [Required(ErrorMessage = "Numele este obligatoriu.")]
    [MaxLength(100, ErrorMessage = "Numele este prea lung.")]
    string Name,

    [Required(ErrorMessage = "E-mailul este obligatoriu.")]
    [EmailAddress(ErrorMessage = "E-mailul nu este valid.")]
    [MaxLength(200, ErrorMessage = "E-mailul este prea lung.")]
    string Email,

    [Required(ErrorMessage = "Parola este obligatorie.")]
    [MinLength(8, ErrorMessage = "Parola trebuie sa aiba cel putin 8 caractere.")]
    [MaxLength(72, ErrorMessage = "Parola este prea lunga.")]
    string Password);

public record LoginRequest(
    [Required(ErrorMessage = "E-mailul este obligatoriu.")] string Email,
    [Required(ErrorMessage = "Parola este obligatorie.")] string Password);

public record UserDto(int Id, string Name, string Email, string Role);

public record AuthResponse(string Token, UserDto User);
