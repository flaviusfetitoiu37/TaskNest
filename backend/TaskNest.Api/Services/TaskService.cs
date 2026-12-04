using Microsoft.EntityFrameworkCore;
using TaskNest.Api.Data;
using TaskNest.Api.Dtos;
using TaskNest.Api.Models;

namespace TaskNest.Api.Services;

public class TaskService(AppDbContext db, ListService lists)
{
    private const int UpcomingDays = 7;
    private const int UpcomingLimit = 5;

    public async Task<List<TaskDto>> GetTasksAsync(int listId, int userId)
    {
        await lists.EnsureAccessAsync(listId, userId);

        return await db.Tasks
            .Where(t => t.ListId == listId)
            .OrderBy(t => t.IsDone)
            .ThenBy(t => t.CreatedAt)
            .Select(t => new TaskDto(
                t.Id,
                t.ListId,
                t.Title,
                t.Description,
                t.DueDate,
                t.IsDone,
                t.CreatedBy.Name))
            .ToListAsync();
    }

    public async Task<List<UpcomingTaskDto>> GetUpcomingAsync(int userId)
    {
        var limit = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(UpcomingDays);

        return await lists.AccessibleTasks(userId)
            .Where(t => !t.IsDone && t.DueDate != null && t.DueDate <= limit)
            .OrderBy(t => t.DueDate)
            .Take(UpcomingLimit)
            .Select(t => new UpcomingTaskDto(t.Id, t.ListId, t.List.Name, t.Title, t.DueDate!.Value))
            .ToListAsync();
    }

    public async Task AddAsync(int listId, SaveTaskRequest request, int userId)
    {
        await lists.EnsureAccessAsync(listId, userId);

        db.Tasks.Add(new TaskItem
        {
            ListId = listId,
            CreatedById = userId,
            Title = request.Title.Trim(),
            Description = CleanText(request.Description),
            DueDate = request.DueDate
        });

        await db.SaveChangesAsync();
    }

    public async Task UpdateAsync(int taskId, SaveTaskRequest request, int userId)
    {
        var task = await GetTaskAsync(taskId, userId);

        task.Title = request.Title.Trim();
        task.Description = CleanText(request.Description);
        task.DueDate = request.DueDate;

        if (task.IsDone != request.IsDone)
        {
            task.IsDone = request.IsDone;
            task.CompletedAt = request.IsDone ? DateTime.UtcNow : null;
        }

        await db.SaveChangesAsync();
    }

    public async Task DeleteAsync(int taskId, int userId)
    {
        var task = await GetTaskAsync(taskId, userId);
        db.Tasks.Remove(task);
        await db.SaveChangesAsync();
    }

    private async Task<TaskItem> GetTaskAsync(int taskId, int userId)
    {
        var task = await db.Tasks.SingleOrDefaultAsync(t => t.Id == taskId)
            ?? throw ApiException.NotFound("Sarcina nu exista.");

        await lists.EnsureAccessAsync(task.ListId, userId);
        return task;
    }

    private static string? CleanText(string? text) =>
        string.IsNullOrWhiteSpace(text) ? null : text.Trim();
}
