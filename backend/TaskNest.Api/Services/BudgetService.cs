using System.Globalization;
using Microsoft.EntityFrameworkCore;
using TaskNest.Api.Data;
using TaskNest.Api.Dtos;
using TaskNest.Api.Models;

namespace TaskNest.Api.Services;

public class BudgetService(AppDbContext db)
{
    public async Task<List<CategoryDto>> GetCategoriesAsync(int userId)
    {
        return await db.Categories
            .Where(c => c.UserId == userId)
            .OrderBy(c => c.Name)
            .Select(c => new CategoryDto(c.Id, c.Name, c.MonthlyLimit))
            .ToListAsync();
    }

    public async Task AddCategoryAsync(SaveCategoryRequest request, int userId)
    {
        var name = request.Name.Trim();
        await EnsureCategoryNameIsFreeAsync(name, userId, exceptCategoryId: null);

        db.Categories.Add(new Category
        {
            Name = name,
            MonthlyLimit = request.MonthlyLimit,
            UserId = userId
        });

        await db.SaveChangesAsync();
    }

    public async Task UpdateCategoryAsync(int categoryId, SaveCategoryRequest request, int userId)
    {
        var category = await db.Categories.SingleOrDefaultAsync(c => c.Id == categoryId && c.UserId == userId)
            ?? throw ApiException.NotFound("Categoria nu exista.");

        var name = request.Name.Trim();
        await EnsureCategoryNameIsFreeAsync(name, userId, exceptCategoryId: categoryId);

        category.Name = name;
        category.MonthlyLimit = request.MonthlyLimit;
        await db.SaveChangesAsync();
    }

    public async Task<List<TransactionDto>> GetTransactionsAsync(string? month, int userId)
    {
        var (start, end) = ParseMonth(month);

        return await db.Transactions
            .Where(t => t.UserId == userId && t.Date >= start && t.Date < end)
            .OrderByDescending(t => t.Date)
            .ThenByDescending(t => t.Id)
            .Select(t => new TransactionDto(
                t.Id,
                t.Type,
                t.Amount,
                t.Date,
                t.Note,
                t.CategoryId,
                t.Category.Name))
            .ToListAsync();
    }

    public async Task AddTransactionAsync(CreateTransactionRequest request, int userId)
    {
        var categoryExists = await db.Categories.AnyAsync(c => c.Id == request.CategoryId && c.UserId == userId);
        if (!categoryExists)
        {
            throw ApiException.BadRequest("Alege o categorie.");
        }

        if (request.Date == default)
        {
            throw ApiException.BadRequest("Alege o data.");
        }

        db.Transactions.Add(new Transaction
        {
            Type = request.Type,
            Amount = request.Amount,
            Date = request.Date,
            Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim(),
            CategoryId = request.CategoryId,
            UserId = userId
        });

        await db.SaveChangesAsync();
    }

    public async Task DeleteTransactionAsync(int transactionId, int userId)
    {
        var transaction = await db.Transactions.SingleOrDefaultAsync(t => t.Id == transactionId && t.UserId == userId)
            ?? throw ApiException.NotFound("Tranzactia nu exista.");

        db.Transactions.Remove(transaction);
        await db.SaveChangesAsync();
    }

    public async Task<BudgetSummaryDto> GetSummaryAsync(string? month, int userId)
    {
        var (start, end) = ParseMonth(month);

        var totals = await db.Transactions
            .Where(t => t.UserId == userId && t.Date >= start && t.Date < end)
            .GroupBy(t => new { t.CategoryId, t.Type })
            .Select(g => new { g.Key.CategoryId, g.Key.Type, Total = g.Sum(t => t.Amount) })
            .ToListAsync();

        var income = totals.Where(t => t.Type == TransactionType.Income).Sum(t => t.Total);
        var expenses = totals.Where(t => t.Type == TransactionType.Expense).Sum(t => t.Total);

        var spentByCategory = totals
            .Where(t => t.Type == TransactionType.Expense)
            .ToDictionary(t => t.CategoryId, t => t.Total);

        var categories = await db.Categories
            .Where(c => c.UserId == userId)
            .OrderBy(c => c.Name)
            .ToListAsync();

        var byCategory = categories
            .Select(c => new CategorySpendingDto(c.Id, c.Name, spentByCategory.GetValueOrDefault(c.Id), c.MonthlyLimit))
            .Where(c => c.Spent > 0 || c.MonthlyLimit != null)
            .OrderByDescending(c => c.Spent)
            .ToList();

        return new BudgetSummaryDto(income, expenses, income - expenses, byCategory);
    }

    private async Task EnsureCategoryNameIsFreeAsync(string name, int userId, int? exceptCategoryId)
    {
        var nameTaken = await db.Categories.AnyAsync(c =>
            c.UserId == userId && c.Name == name && (exceptCategoryId == null || c.Id != exceptCategoryId));

        if (nameTaken)
        {
            throw ApiException.Conflict("Ai deja o categorie cu acest nume.");
        }
    }

    private static (DateOnly Start, DateOnly End) ParseMonth(string? month)
    {
        var isValid = DateOnly.TryParseExact(
            month + "-01",
            "yyyy-MM-dd",
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out var start);

        if (!isValid)
        {
            throw ApiException.BadRequest("Luna trebuie sa fie de forma AAAA-LL.");
        }

        return (start, start.AddMonths(1));
    }
}
