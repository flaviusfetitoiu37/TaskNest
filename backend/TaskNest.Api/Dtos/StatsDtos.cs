namespace TaskNest.Api.Dtos;

public record WeeklyTasksDto(DateOnly WeekStart, int Done);

public record StatsDto(int TotalTasks, int DoneTasks, List<WeeklyTasksDto> Weeks);
