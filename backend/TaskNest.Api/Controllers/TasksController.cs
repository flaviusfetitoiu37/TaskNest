using Microsoft.AspNetCore.Mvc;
using TaskNest.Api.Dtos;
using TaskNest.Api.Services;

namespace TaskNest.Api.Controllers;

[Route("api/tasks")]
public class TasksController(TaskService tasks) : ApiControllerBase
{
    [HttpGet("upcoming")]
    public Task<List<UpcomingTaskDto>> GetUpcoming() => tasks.GetUpcomingAsync(UserId);

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, SaveTaskRequest request)
    {
        await tasks.UpdateAsync(id, request, UserId);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        await tasks.DeleteAsync(id, UserId);
        return NoContent();
    }
}
