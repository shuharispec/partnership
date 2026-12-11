using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using Partnership.Application.Campaigns;
using Partnership.Application.Campaigns.Commands;
using Partnership.Application.Campaigns.Queries.GetAdhesions;
using Partnership.Application.Campaigns.Queries.GetCampaignDetail;
using Partnership.Application.Campaigns.Queries.GetCampaigns;
using Partnership.Application.CapTable;
using Partnership.Application.CapTable.Queries.ExportCapTableLedger;
using Partnership.Application.CapTable.Queries.GetCapTableEvolution;
using Partnership.Application.CapTable.Queries.GetCapTableLedger;
using Partnership.Application.CapTable.Queries.GetCapTableSummary;
using Partnership.Application.Common.CQRS;
using Partnership.Application.Common.Models;
using Partnership.Application.Partners;
using Partnership.Application.Partners.Commands.CreatePartner;
using Partnership.Application.Partners.Commands.DeletePartner;
using Partnership.Application.Partners.Commands.UpdatePartner;
using Partnership.Application.Partners.Queries.GetPartnerById;
using Partnership.Application.Partners.Queries.GetPartners;
using Partnership.Application.People;
using Partnership.Application.People.Commands.PromoteToAdmin;
using Partnership.Application.People.Queries.GetPeople;
using Partnership.Application.Treasury;
using Partnership.Application.Treasury.Commands.RegisterTreasuryIntake;
using Partnership.Application.Treasury.Commands.TransferQuotaLot;
using Partnership.Application.Treasury.Commands.WriteOffTreasuryLot;
using Partnership.Application.Treasury.Queries.GetTreasuryLotById;
using Partnership.Application.Treasury.Queries.GetTreasuryLots;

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
        services.AddScoped<IQueryHandler<GetCapTableLedgerQuery, PagedResult<CapTableLedgerEntryDto>>, GetCapTableLedgerQueryHandler>();
        services.AddScoped<IQueryHandler<ExportCapTableLedgerQuery, CapTableLedgerExportResult>, ExportCapTableLedgerQueryHandler>();
        services.AddScoped<IQueryHandler<GetCapTableEvolutionQuery, CapTableEvolutionDto>, GetCapTableEvolutionQueryHandler>();

        services.AddScoped<IQueryHandler<GetCampaignsQuery, CampaignsSummaryDto>, GetCampaignsQueryHandler>();
        services.AddScoped<IQueryHandler<GetCampaignDetailQuery, CampaignDetailDto?>, GetCampaignDetailQueryHandler>();
        services.AddScoped<ICommandHandler<CreateCampaignCommand, CampaignDto>, CreateCampaignCommandHandler>();
        services.AddScoped<ICommandHandler<UpdateCampaignCommand, CampaignDto?>, UpdateCampaignCommandHandler>();
        services.AddScoped<ICommandHandler<PublishCampaignCommand, CampaignDto?>, PublishCampaignCommandHandler>();
        services.AddScoped<ICommandHandler<CloseCampaignCommand, CampaignDto?>, CloseCampaignCommandHandler>();
        services.AddScoped<ICommandHandler<SubmitAdhesionCommand, AdhesionRequestDto?>, SubmitAdhesionCommandHandler>();
        services.AddScoped<IQueryHandler<GetAdhesionsQuery, AdhesionQueueSummaryDto>, GetAdhesionsQueryHandler>();
        services.AddScoped<ICommandHandler<ApproveAdhesionCommand, AdhesionQueueItemDto?>, ApproveAdhesionCommandHandler>();
        services.AddScoped<ICommandHandler<RejectAdhesionCommand, AdhesionQueueItemDto?>, RejectAdhesionCommandHandler>();

        services.AddScoped<IQueryHandler<GetPeopleQuery, IReadOnlyList<PersonSummaryDto>>, GetPeopleQueryHandler>();
        services.AddScoped<ICommandHandler<PromoteToAdminCommand, PersonSummaryDto?>, PromoteToAdminCommandHandler>();

        services.AddScoped<IQueryHandler<GetTreasuryLotsQuery, TreasuryLotsResponseDto>, GetTreasuryLotsQueryHandler>();
        services.AddScoped<IQueryHandler<GetTreasuryLotByIdQuery, QuotaLotDto?>, GetTreasuryLotByIdQueryHandler>();
        services.AddScoped<ICommandHandler<RegisterTreasuryIntakeCommand, QuotaLotDto>, RegisterTreasuryIntakeCommandHandler>();
        services.AddScoped<ICommandHandler<WriteOffTreasuryLotCommand, QuotaLotDto>, WriteOffTreasuryLotCommandHandler>();
        services.AddScoped<ICommandHandler<TransferQuotaLotCommand, LotTransferResultDto>, TransferQuotaLotCommandHandler>();

        return services;
    }
}
