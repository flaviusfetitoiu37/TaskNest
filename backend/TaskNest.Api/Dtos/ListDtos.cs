using System.ComponentModel.DataAnnotations;

namespace TaskNest.Api.Dtos;

public record SaveListRequest(
    [Required(ErrorMessage = "Numele listei este obligatoriu.")]
    [MaxLength(100, ErrorMessage = "Numele listei este prea lung.")]
    string Name);

public record InviteMemberRequest(
    [Required(ErrorMessage = "E-mailul este obligatoriu.")] string Email);

public record ListSummaryDto(int Id, string Name, bool IsOwner, int OpenTaskCount, int MemberCount);

public record MemberDto(int UserId, string Name, bool IsOwner);

public record ListDetailsDto(int Id, string Name, bool IsOwner, List<MemberDto> Members);

public record SaveTaskRequest(
    [Required(ErrorMessage = "Titlul sarcinii este obligatoriu.")]
    [MaxLength(200, ErrorMessage = "Titlul este prea lung.")]
    string Title,

    [MaxLength(1000, ErrorMessage = "Descrierea este prea lunga.")]
    string? Description,

    DateOnly? DueDate,
    bool IsDone = false);

public record TaskDto(
    int Id,
    int ListId,
    string Title,
    string? Description,
    DateOnly? DueDate,
    bool IsDone,
    string CreatedByName);

public record UpcomingTaskDto(int Id, int ListId, string ListName, string Title, DateOnly DueDate);
