namespace TaskNest.Api.Models;

public enum TransactionType
{
    Income,
    Expense
}

public class Category
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public decimal? MonthlyLimit { get; set; }

    public int UserId { get; set; }
    public User User { get; set; } = null!;

    public static readonly string[] DefaultNames = ["Salariu", "Mancare", "Transport", "Facturi", "Altele"];
}

public class Transaction
{
    public int Id { get; set; }
    public TransactionType Type { get; set; }
    public decimal Amount { get; set; }
    public DateOnly Date { get; set; }
    public string? Note { get; set; }

    public int UserId { get; set; }
    public User User { get; set; } = null!;

    public int CategoryId { get; set; }
    public Category Category { get; set; } = null!;
}
