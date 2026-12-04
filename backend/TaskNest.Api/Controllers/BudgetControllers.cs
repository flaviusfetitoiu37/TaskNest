using Microsoft.AspNetCore.Mvc;
using TaskNest.Api.Dtos;
using TaskNest.Api.Services;

namespace TaskNest.Api.Controllers;

[Route("api/categories")]
public class CategoriesController(BudgetService budget) : ApiControllerBase
{
    [HttpGet]
    public Task<List<CategoryDto>> GetCategories() => budget.GetCategoriesAsync(UserId);

    [HttpPost]
    public async Task<IActionResult> Add(SaveCategoryRequest request)
    {
        await budget.AddCategoryAsync(request, UserId);
        return NoContent();
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, SaveCategoryRequest request)
    {
        await budget.UpdateCategoryAsync(id, request, UserId);
        return NoContent();
    }
}

[Route("api/transactions")]
public class TransactionsController(BudgetService budget) : ApiControllerBase
{
    [HttpGet]
    public Task<List<TransactionDto>> GetTransactions([FromQuery] string? month) =>
        budget.GetTransactionsAsync(month, UserId);

    [HttpPost]
    public async Task<IActionResult> Add(CreateTransactionRequest request)
    {
        await budget.AddTransactionAsync(request, UserId);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        await budget.DeleteTransactionAsync(id, UserId);
        return NoContent();
    }
}

[Route("api/budget")]
public class BudgetController(BudgetService budget) : ApiControllerBase
{
    [HttpGet("summary")]
    public Task<BudgetSummaryDto> GetSummary([FromQuery] string? month) =>
        budget.GetSummaryAsync(month, UserId);
}
