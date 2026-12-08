namespace Partnership.Application.Auth;

public static class AppRoles
{
    public const string Admin = "Admin";
    public const string Partner = "Partner";
    public const string NewUser = "NewUser";

    public static readonly string[] All = [Admin, Partner, NewUser];
}
