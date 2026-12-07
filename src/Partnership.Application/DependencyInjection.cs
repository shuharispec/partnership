using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using Partnership.Application.CapTable;
using Partnership.Application.CapTable.Queries.GetCapTableSummary;
using Partnership.Application.Common.CQRS;
using Partnership.Application.Common.Models;
using Partnership.Application.Partners;
using Partnership.Application.Partners.Commands.CreatePartner;
using Partnership.Application.Partners.Commands.DeletePartner;
using Partnership.Application.Partners.Commands.UpdatePartner;
using Partnership.Application.Partners.Queries.GetPartnerById;
using Partnership.Application.Partners.Queries.GetPartners;

namespace Partnership.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddValidatorsFromAssembly(typeof(DependencyInjection).Assembly);

        services.AddScoped<ICommandHandler<CreatePartnerCommand, PartnerDto>, CreatePartnerCommandHandler>();
        services.AddScoped<ICommandHandler<UpdatePartnerCommand, PartnerDto?>, UpdatePartnerCommandHandler>();
        services.AddScoped<ICommandHandler<DeletePartnerCommand, bool>, DeletePartnerCommandHandler>();
        services.AddScoped<IQueryHandler<GetPartnerByIdQuery, PartnerDto?>, GetPartnerByIdQueryHandler>();
        services.AddScoped<IQueryHandler<GetPartnersQuery, PagedResult<PartnerDto>>, GetPartnersQueryHandler>();
        services.AddScoped<IQueryHandler<GetCapTableSummaryQuery, CapTableSummaryDto>, GetCapTableSummaryQueryHandler>();

        return services;
    }
}
