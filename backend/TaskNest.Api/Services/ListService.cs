using Microsoft.EntityFrameworkCore;
using TaskNest.Api.Data;
using TaskNest.Api.Dtos;
using TaskNest.Api.Models;

namespace TaskNest.Api.Services;

public class ListService(AppDbContext db)
{
    public async Task<List<ListSummaryDto>> GetListsAsync(int userId)
    {
        return await db.TaskLists
            .Where(l => l.OwnerId == userId || l.Members.Any(m => m.UserId == userId))
            .OrderBy(l => l.Name)
            .Select(l => new ListSummaryDto(
                l.Id,
                l.Name,
                l.OwnerId == userId,
                l.Tasks.Count(t => !t.IsDone),
                l.Members.Count))
            .ToListAsync();
    }

    public async Task<ListDetailsDto> GetListAsync(int listId, int userId)
    {
        var list = await db.TaskLists
            .Include(l => l.Owner)
            .Include(l => l.Members).ThenInclude(m => m.User)
            .SingleOrDefaultAsync(l => l.Id == listId)
            ?? throw ApiException.NotFound("Lista nu exista.");

        if (!CanAccess(list, userId))
        {
            throw ApiException.Forbidden("Nu ai acces la aceasta lista.");
        }

        var members = new List<MemberDto> { new(list.OwnerId, list.Owner.Name, true) };
        members.AddRange(list.Members
            .OrderBy(m => m.JoinedAt)
            .Select(m => new MemberDto(m.UserId, m.User.Name, false)));

        return new ListDetailsDto(list.Id, list.Name, list.OwnerId == userId, members);
    }

    public async Task<ListSummaryDto> CreateAsync(SaveListRequest request, int userId)
    {
        var list = new TaskList { Name = request.Name.Trim(), OwnerId = userId };
        db.TaskLists.Add(list);
        await db.SaveChangesAsync();

        return new ListSummaryDto(list.Id, list.Name, true, 0, 0);
    }

    public async Task RenameAsync(int listId, SaveListRequest request, int userId)
    {
        var list = await GetOwnedListAsync(listId, userId);
        list.Name = request.Name.Trim();
        await db.SaveChangesAsync();
    }

    public async Task DeleteAsync(int listId, int userId)
    {
        var list = await GetOwnedListAsync(listId, userId);
        db.Tasks.RemoveRange(db.Tasks.Where(t => t.ListId == listId));
        db.TaskLists.Remove(list);
        await db.SaveChangesAsync();
    }

    public async Task InviteAsync(int listId, InviteMemberRequest request, int userId)
    {
        var list = await GetOwnedListAsync(listId, userId);

        var email = AuthService.NormalizeEmail(request.Email);
        var invited = await db.Users.SingleOrDefaultAsync(u => u.Email == email)
            ?? throw ApiException.NotFound("Utilizator inexistent.");

        if (CanAccess(list, invited.Id))
        {
            throw ApiException.Conflict("Utilizatorul este deja in lista.");
        }

        db.ListMembers.Add(new ListMember { ListId = list.Id, UserId = invited.Id });
        await db.SaveChangesAsync();
    }

    public async Task RemoveMemberAsync(int listId, int memberUserId, int userId)
    {
        var list = await GetOwnedListAsync(listId, userId);

        var member = list.Members.SingleOrDefault(m => m.UserId == memberUserId)
            ?? throw ApiException.NotFound("Utilizatorul nu este membru al listei.");

        db.ListMembers.Remove(member);
        await db.SaveChangesAsync();
    }

    public IQueryable<TaskItem> AccessibleTasks(int userId) =>
        db.Tasks.Where(t => t.List.OwnerId == userId || t.List.Members.Any(m => m.UserId == userId));

    public async Task EnsureAccessAsync(int listId, int userId)
    {
        var list = await db.TaskLists
            .Include(l => l.Members)
            .SingleOrDefaultAsync(l => l.Id == listId)
            ?? throw ApiException.NotFound("Lista nu exista.");

        if (!CanAccess(list, userId))
        {
            throw ApiException.Forbidden("Nu ai acces la aceasta lista.");
        }
    }

    private async Task<TaskList> GetOwnedListAsync(int listId, int userId)
    {
        var list = await db.TaskLists
            .Include(l => l.Members)
            .SingleOrDefaultAsync(l => l.Id == listId)
            ?? throw ApiException.NotFound("Lista nu exista.");

        if (list.OwnerId != userId)
        {
            throw ApiException.Forbidden("Doar proprietarul listei poate face asta.");
        }

        return list;
    }

    private static bool CanAccess(TaskList list, int userId) =>
        list.OwnerId == userId || list.Members.Any(m => m.UserId == userId);
}
