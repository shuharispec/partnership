namespace Partnership.Application.Auth;

public static class AppRoles
{
    public const string Admin = "Admin";
    public const string Partner = "Partner";
    public const string User = "User";

    public static readonly string[] All = [Admin, Partner, User];
}
