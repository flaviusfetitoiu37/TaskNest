using Microsoft.EntityFrameworkCore;
using TaskNest.Api.Dtos;
using TaskNest.Api.Models;

namespace TaskNest.Api.Tests;

public class BudgetServiceTests
{
    private static readonly DateOnly November = new(2026, 11, 1);

    private static CreateTransactionRequest Expense(decimal amount, DateOnly date, int categoryId, string? note = null) =>
        new(TransactionType.Expense, amount, date, categoryId, note);

    [Fact]
    public async Task Summary_is_income_minus_expenses_with_spending_per_category()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var salary = await app.CategoryAsync(ana, "Salariu");
        var food = await app.CategoryAsync(ana, "Mancare");
        var transport = await app.CategoryAsync(ana, "Transport");
        await app.Budget.UpdateCategoryAsync(food.Id, new SaveCategoryRequest("Mancare", 500), ana.Id);

        await app.Budget.AddTransactionAsync(
            new CreateTransactionRequest(TransactionType.Income, 2000m, November, salary.Id, null), ana.Id);
        await app.Budget.AddTransactionAsync(Expense(250m, November.AddDays(2), food.Id), ana.Id);
        await app.Budget.AddTransactionAsync(Expense(100m, November.AddDays(5), transport.Id), ana.Id);

        var summary = await app.Budget.GetSummaryAsync("2026-11", ana.Id);

        Assert.Equal(2000m, summary.Income);
        Assert.Equal(350m, summary.Expenses);
        Assert.Equal(1650m, summary.Available);
        Assert.Equal(new[] { "Mancare", "Transport" }, summary.ByCategory.Select(c => c.Name));
        Assert.Equal(250m, summary.ByCategory[0].Spent);
        Assert.Equal(500m, summary.ByCategory[0].MonthlyLimit);
        Assert.Null(summary.ByCategory[1].MonthlyLimit);
    }

    [Fact]
    public async Task Summary_lists_categories_that_have_a_limit_even_without_spending()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var transport = await app.CategoryAsync(ana, "Transport");
        await app.Budget.UpdateCategoryAsync(transport.Id, new SaveCategoryRequest("Transport", 200), ana.Id);

        var summary = await app.Budget.GetSummaryAsync("2026-11", ana.Id);

        var category = Assert.Single(summary.ByCategory);
        Assert.Equal("Transport", category.Name);
        Assert.Equal(0m, category.Spent);
        Assert.Equal(0m, summary.Income);
        Assert.Equal(0m, summary.Available);
    }

    [Fact]
    public async Task Summary_and_transactions_only_cover_the_requested_month()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var food = await app.CategoryAsync(ana, "Mancare");
        await app.Budget.AddTransactionAsync(Expense(10m, new DateOnly(2026, 10, 31), food.Id), ana.Id);
        await app.Budget.AddTransactionAsync(Expense(20m, new DateOnly(2026, 11, 1), food.Id), ana.Id);
        await app.Budget.AddTransactionAsync(Expense(30m, new DateOnly(2026, 11, 30), food.Id), ana.Id);
        await app.Budget.AddTransactionAsync(Expense(40m, new DateOnly(2026, 12, 1), food.Id), ana.Id);

        var summary = await app.Budget.GetSummaryAsync("2026-11", ana.Id);
        var transactions = await app.Budget.GetTransactionsAsync("2026-11", ana.Id);

        Assert.Equal(50m, summary.Expenses);
        Assert.Equal(new[] { 30m, 20m }, transactions.Select(t => t.Amount));
    }

    [Fact]
    public async Task Data_of_other_users_is_never_included()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var food = await app.CategoryAsync(ana, "Mancare");
        await app.Budget.AddTransactionAsync(Expense(99m, November, food.Id), ana.Id);

        Assert.Empty(await app.Budget.GetTransactionsAsync("2026-11", mihai.Id));
        Assert.Equal(0m, (await app.Budget.GetSummaryAsync("2026-11", mihai.Id)).Expenses);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("noiembrie")]
    [InlineData("2026-13")]
    public async Task Invalid_month_is_rejected(string? month)
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");

        var exception = await Assertions.ThrowsApiAsync(() => app.Budget.GetSummaryAsync(month, ana.Id), 400);
        await Assertions.ThrowsApiAsync(() => app.Budget.GetTransactionsAsync(month, ana.Id), 400);

        Assert.Equal("Luna trebuie sa fie de forma AAAA-LL.", exception.Message);
    }

    [Fact]
    public async Task AddTransaction_trims_the_note_and_drops_a_blank_one()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var food = await app.CategoryAsync(ana, "Mancare");

        await app.Budget.AddTransactionAsync(Expense(10m, November, food.Id, "  Pizza  "), ana.Id);
        await app.Budget.AddTransactionAsync(Expense(15m, November, food.Id, "   "), ana.Id);

        var notes = await app.Db.Transactions.OrderBy(t => t.Id).Select(t => t.Note).ToListAsync();
        Assert.Equal("Pizza", notes[0]);
        Assert.Null(notes[1]);
    }

    [Fact]
    public async Task AddTransaction_rejects_a_foreign_category_and_a_missing_date()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var anaFood = await app.CategoryAsync(ana, "Mancare");

        var foreign = await Assertions.ThrowsApiAsync(
            () => app.Budget.AddTransactionAsync(Expense(10m, November, anaFood.Id), mihai.Id), 400);
        Assert.Equal("Alege o categorie.", foreign.Message);

        var noDate = await Assertions.ThrowsApiAsync(
            () => app.Budget.AddTransactionAsync(Expense(10m, default, anaFood.Id), ana.Id), 400);
        Assert.Equal("Alege o data.", noDate.Message);

        Assert.Empty(await app.Db.Transactions.ToListAsync());
    }

    [Fact]
    public async Task DeleteTransaction_only_works_for_the_owner()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var food = await app.CategoryAsync(ana, "Mancare");
        await app.Budget.AddTransactionAsync(Expense(10m, November, food.Id), ana.Id);
        var transaction = await app.Db.Transactions.SingleAsync();

        await Assertions.ThrowsApiAsync(() => app.Budget.DeleteTransactionAsync(transaction.Id, mihai.Id), 404);
        await app.Budget.DeleteTransactionAsync(transaction.Id, ana.Id);

        Assert.Empty(await app.Db.Transactions.ToListAsync());
    }

    [Fact]
    public async Task Category_names_are_unique_per_user()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");

        await app.Budget.AddCategoryAsync(new SaveCategoryRequest("  Sport  ", 100), ana.Id);
        await app.Budget.AddCategoryAsync(new SaveCategoryRequest("Sport", null), mihai.Id);

        var duplicate = await Assertions.ThrowsApiAsync(
            () => app.Budget.AddCategoryAsync(new SaveCategoryRequest("Sport", null), ana.Id), 409);
        Assert.Equal("Ai deja o categorie cu acest nume.", duplicate.Message);
        Assert.Equal(100m, (await app.CategoryAsync(ana, "Sport")).MonthlyLimit);
    }

    [Fact]
    public async Task UpdateCategory_allows_keeping_the_name_but_not_taking_another_one()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var food = await app.CategoryAsync(ana, "Mancare");

        await app.Budget.UpdateCategoryAsync(food.Id, new SaveCategoryRequest("Mancare", 300), ana.Id);
        Assert.Equal(300m, (await app.CategoryAsync(ana, "Mancare")).MonthlyLimit);

        await Assertions.ThrowsApiAsync(
            () => app.Budget.UpdateCategoryAsync(food.Id, new SaveCategoryRequest("Transport", null), ana.Id), 409);
        await Assertions.ThrowsApiAsync(
            () => app.Budget.UpdateCategoryAsync(food.Id, new SaveCategoryRequest("Mancare", null), mihai.Id), 404);
    }
}
