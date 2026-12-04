using Microsoft.AspNetCore.Mvc;
using TaskNest.Api.Dtos;
using TaskNest.Api.Services;

namespace TaskNest.Api.Controllers;

[Route("api/lists")]
public class ListsController(ListService lists, TaskService tasks) : ApiControllerBase
{
    [HttpGet]
    public Task<List<ListSummaryDto>> GetLists() => lists.GetListsAsync(UserId);

    [HttpGet("{id:int}")]
    public Task<ListDetailsDto> GetList(int id) => lists.GetListAsync(id, UserId);

    [HttpPost]
    public Task<ListSummaryDto> Create(SaveListRequest request) => lists.CreateAsync(request, UserId);

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Rename(int id, SaveListRequest request)
    {
        await lists.RenameAsync(id, request, UserId);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        await lists.DeleteAsync(id, UserId);
        return NoContent();
    }

    [HttpPost("{id:int}/members")]
    public async Task<IActionResult> Invite(int id, InviteMemberRequest request)
    {
        await lists.InviteAsync(id, request, UserId);
        return NoContent();
    }

    [HttpDelete("{id:int}/members/{memberId:int}")]
    public async Task<IActionResult> RemoveMember(int id, int memberId)
    {
        await lists.RemoveMemberAsync(id, memberId, UserId);
        return NoContent();
    }

    [HttpGet("{id:int}/tasks")]
    public Task<List<TaskDto>> GetTasks(int id) => tasks.GetTasksAsync(id, UserId);

    [HttpPost("{id:int}/tasks")]
    public async Task<IActionResult> AddTask(int id, SaveTaskRequest request)
    {
        await tasks.AddAsync(id, request, UserId);
        return NoContent();
    }
}
