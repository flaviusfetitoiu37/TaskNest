using System.ComponentModel.DataAnnotations;

namespace TaskNest.Api.Dtos;

public record SaveResourceRequest(
    [Required(ErrorMessage = "Numele resursei este obligatoriu.")]
    [MaxLength(100, ErrorMessage = "Numele resursei este prea lung.")]
    string Name,

    [MaxLength(300, ErrorMessage = "Descrierea este prea lunga.")]
    string? Description,

    bool IsActive = true);

public record ResourceDto(int Id, string Name, string? Description, bool IsActive);

public record CreateReservationRequest(int ResourceId, DateTimeOffset StartTime, DateTimeOffset EndTime);

public record ReservationDto(
    int Id,
    int ResourceId,
    string ResourceName,
    string UserName,
    bool IsMine,
    DateTime StartTime,
    DateTime EndTime);
