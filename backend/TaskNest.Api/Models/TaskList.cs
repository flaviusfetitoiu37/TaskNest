namespace TaskNest.Api.Models;

public class TaskList
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public int OwnerId { get; set; }
    public User Owner { get; set; } = null!;

    public List<ListMember> Members { get; set; } = [];
    public List<TaskItem> Tasks { get; set; } = [];
}

public class ListMember
{
    public int ListId { get; set; }
    public TaskList List { get; set; } = null!;

    public int UserId { get; set; }
    public User User { get; set; } = null!;

    public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
}
