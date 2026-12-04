using Microsoft.EntityFrameworkCore;
using TaskNest.Api.Dtos;

namespace TaskNest.Api.Services;

public class StatsService(ListService lists)
{
    private const int WeekCount = 5;

    public async Task<StatsDto> GetAsync(int userId)
    {
        var tasks = lists.AccessibleTasks(userId);

        var totalTasks = await tasks.CountAsync();
        var doneTasks = await tasks.CountAsync(t => t.IsDone);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var daysSinceMonday = ((int)today.DayOfWeek + 6) % 7;
        var firstWeek = today.AddDays(-daysSinceMonday - 7 * (WeekCount - 1));
        var since = firstWeek.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);

        var completedDays = (await tasks
                .Where(t => t.CompletedAt >= since)
                .Select(t => t.CompletedAt!.Value)
                .ToListAsync())
            .Select(DateOnly.FromDateTime)
            .ToList();

        var weeks = new List<WeeklyTasksDto>();
        for (var i = 0; i < WeekCount; i++)
        {
            var weekStart = firstWeek.AddDays(7 * i);
            var weekEnd = weekStart.AddDays(7);
            var done = completedDays.Count(day => day >= weekStart && day < weekEnd);
            weeks.Add(new WeeklyTasksDto(weekStart, done));
        }

        return new StatsDto(totalTasks, doneTasks, weeks);
    }
}
