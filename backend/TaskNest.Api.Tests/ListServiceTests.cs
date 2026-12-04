using Microsoft.EntityFrameworkCore;
using TaskNest.Api.Dtos;

namespace TaskNest.Api.Tests;

public class ListServiceTests
{
    [Fact]
    public async Task Create_trims_the_name_and_makes_the_user_owner()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");

        var list = await app.Lists.CreateAsync(new SaveListRequest("  Cumparaturi  "), ana.Id);

        Assert.Equal("Cumparaturi", list.Name);
        Assert.True(list.IsOwner);
        Assert.Equal(0, list.OpenTaskCount);
        Assert.Equal(ana.Id, (await app.Db.TaskLists.SingleAsync()).OwnerId);
    }

    [Fact]
    public async Task GetLists_returns_owned_and_shared_lists_only()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var ioana = await app.AddUserAsync("Ioana");
        await app.AddListAsync("Cumparaturi", ana, mihai);
        await app.AddListAsync("Facultate", ana);
        await app.AddListAsync("Mihai personal", mihai);

        var forAna = await app.Lists.GetListsAsync(ana.Id);
        var forMihai = await app.Lists.GetListsAsync(mihai.Id);
        var forIoana = await app.Lists.GetListsAsync(ioana.Id);

        Assert.Equal(new[] { "Cumparaturi", "Facultate" }, forAna.Select(l => l.Name));
        Assert.Equal(new[] { "Cumparaturi", "Mihai personal" }, forMihai.Select(l => l.Name));
        Assert.Empty(forIoana);
        Assert.True(forAna.First().IsOwner);
        Assert.False(forMihai.First().IsOwner);
    }

    [Fact]
    public async Task GetList_lists_the_owner_first_then_members()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var list = await app.AddListAsync("Cumparaturi", ana, mihai);

        var details = await app.Lists.GetListAsync(list.Id, mihai.Id);

        Assert.Equal(2, details.Members.Count);
        Assert.True(details.Members[0].IsOwner);
        Assert.Equal("Ana", details.Members[0].Name);
        Assert.Equal("Mihai", details.Members[1].Name);
        Assert.False(details.IsOwner);
    }

    [Fact]
    public async Task GetList_rejects_users_without_access_and_missing_lists()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var ioana = await app.AddUserAsync("Ioana");
        var list = await app.AddListAsync("Facultate", ana);

        await Assertions.ThrowsApiAsync(() => app.Lists.GetListAsync(list.Id, ioana.Id), 403);
        await Assertions.ThrowsApiAsync(() => app.Lists.GetListAsync(9999, ana.Id), 404);
    }

    [Fact]
    public async Task Only_the_owner_can_rename_delete_or_invite()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var ioana = await app.AddUserAsync("Ioana");
        var list = await app.AddListAsync("Cumparaturi", ana, mihai);

        await Assertions.ThrowsApiAsync(
            () => app.Lists.RenameAsync(list.Id, new SaveListRequest("Alt nume"), mihai.Id), 403);
        await Assertions.ThrowsApiAsync(
            () => app.Lists.DeleteAsync(list.Id, mihai.Id), 403);
        await Assertions.ThrowsApiAsync(
            () => app.Lists.InviteAsync(list.Id, new InviteMemberRequest(ioana.Email), mihai.Id), 403);
    }

    [Fact]
    public async Task Invite_adds_a_member_who_can_then_access_the_list()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var list = await app.AddListAsync("Facultate", ana);

        await app.Lists.InviteAsync(list.Id, new InviteMemberRequest(" MIHAI@test.ro "), ana.Id);

        var details = await app.Lists.GetListAsync(list.Id, mihai.Id);
        Assert.Contains(details.Members, m => m.UserId == mihai.Id);
    }

    [Fact]
    public async Task Invite_rejects_unknown_users_and_people_already_in_the_list()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var list = await app.AddListAsync("Cumparaturi", ana, mihai);

        var unknown = await Assertions.ThrowsApiAsync(
            () => app.Lists.InviteAsync(list.Id, new InviteMemberRequest("nimeni@test.ro"), ana.Id),
            404);
        Assert.Equal("Utilizator inexistent.", unknown.Message);

        await Assertions.ThrowsApiAsync(
            () => app.Lists.InviteAsync(list.Id, new InviteMemberRequest(mihai.Email), ana.Id), 409);
        await Assertions.ThrowsApiAsync(
            () => app.Lists.InviteAsync(list.Id, new InviteMemberRequest(ana.Email), ana.Id), 409);
    }

    [Fact]
    public async Task RemoveMember_takes_away_access()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var mihai = await app.AddUserAsync("Mihai");
        var list = await app.AddListAsync("Cumparaturi", ana, mihai);

        await app.Lists.RemoveMemberAsync(list.Id, mihai.Id, ana.Id);

        await Assertions.ThrowsApiAsync(() => app.Lists.GetListAsync(list.Id, mihai.Id), 403);
        await Assertions.ThrowsApiAsync(
            () => app.Lists.RemoveMemberAsync(list.Id, mihai.Id, ana.Id), 404);
    }

    [Fact]
    public async Task Delete_removes_the_list_and_its_tasks()
    {
        using var app = new TestApp();
        var ana = await app.AddUserAsync("Ana");
        var list = await app.AddListAsync("Facultate", ana);
        await app.Tasks.AddAsync(list.Id, new SaveTaskRequest("Tema", null, null), ana.Id);

        await app.Lists.DeleteAsync(list.Id, ana.Id);

        Assert.Empty(await app.Db.TaskLists.ToListAsync());
        Assert.Empty(await app.Db.Tasks.ToListAsync());
    }
}
