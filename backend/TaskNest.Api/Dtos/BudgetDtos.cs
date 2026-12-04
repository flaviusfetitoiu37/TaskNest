using System.ComponentModel.DataAnnotations;
using TaskNest.Api.Models;

namespace TaskNest.Api.Dtos;

public record SaveCategoryRequest(
    [Required(ErrorMessage = "Numele categoriei este obligatoriu.")]
    [MaxLength(50, ErrorMessage = "Numele categoriei este prea lung.")]
    string Name,

    [Range(0.01, 100000000, ErrorMessage = "Limita trebuie sa fie mai mare ca 0.")]
    decimal? MonthlyLimit);

public record CategoryDto(int Id, string Name, decimal? MonthlyLimit);

public record CreateTransactionRequest(
    TransactionType Type,

    [Range(0.01, 100000000, ErrorMessage = "Suma trebuie sa fie mai mare ca 0.")]
    decimal Amount,

    DateOnly Date,
    int CategoryId,

    [MaxLength(200, ErrorMessage = "Nota este prea lunga.")]
    string? Note);

public record TransactionDto(
    int Id,
    TransactionType Type,
    decimal Amount,
    DateOnly Date,
    string? Note,
    int CategoryId,
    string CategoryName);

public record CategorySpendingDto(int CategoryId, string Name, decimal Spent, decimal? MonthlyLimit);

public record BudgetSummaryDto(
    decimal Income,
    decimal Expenses,
    decimal Available,
    List<CategorySpendingDto> ByCategory);
