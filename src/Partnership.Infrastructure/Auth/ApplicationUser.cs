using Microsoft.AspNetCore.Identity;

namespace Partnership.Infrastructure.Auth;

public sealed class ApplicationUser : IdentityUser<Guid>
{
    public string? FullName { get; set; }
    public Guid PersonId { get; set; }
}
