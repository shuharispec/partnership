using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Partnership.Domain.CapTable;
using Partnership.Domain.Partners;
using Partnership.Domain.Treasury;

namespace Partnership.Infrastructure.Persistence.Configurations;

public sealed class CapTableLedgerEntryConfiguration : IEntityTypeConfiguration<CapTableLedgerEntry>
{
    public void Configure(EntityTypeBuilder<CapTableLedgerEntry> builder)
    {
        builder.ToTable("cap_table_ledger_entries", table =>
        {
            table.HasCheckConstraint(
                "ck_cap_table_ledger_event_type",
                "event_type IN ('Intake', 'WriteOff', 'AdhesionAllocation', 'Transfer', 'Split')");
            table.HasCheckConstraint(
                "ck_cap_table_ledger_quantity",
                "quantity > 0");
            table.HasCheckConstraint(
                "ck_cap_table_ledger_unit_value",
                "unit_value IS NULL OR unit_value >= 0");
            table.HasCheckConstraint(
                "ck_cap_table_ledger_non_negative_before",
                "total_authorized_before >= 0 AND in_treasury_before >= 0 AND distributed_before >= 0");
            table.HasCheckConstraint(
                "ck_cap_table_ledger_balance_before",
                "in_treasury_before + distributed_before = total_authorized_before");
            table.HasCheckConstraint(
                "ck_cap_table_ledger_non_negative_after",
                "total_authorized_after >= 0 AND in_treasury_after >= 0 AND distributed_after >= 0");
            table.HasCheckConstraint(
                "ck_cap_table_ledger_balance_after",
                "in_treasury_after + distributed_after = total_authorized_after");
        });

        builder.HasKey(e => e.Id);
        builder.Ignore(e => e.DomainEvents);

        builder.Property(e => e.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(e => e.SequenceNumber)
            .HasColumnName("sequence_number")
            .UseIdentityByDefaultColumn()
            .ValueGeneratedOnAdd();

        builder.Property(e => e.EventType)
            .HasColumnName("event_type")
            .HasConversion<string>()
            .HasMaxLength(32)
            .IsRequired();

        builder.Property(e => e.OccurredAt)
            .HasColumnName("occurred_at")
            .IsRequired();

        builder.Property(e => e.EffectiveDate)
            .HasColumnName("effective_date");

        builder.Property(e => e.ActorUserId)
            .HasColumnName("actor_user_id");

        builder.Property(e => e.ActorDisplayName)
            .HasColumnName("actor_display_name")
            .HasMaxLength(CapTableLedgerEntry.MaxActorDisplayNameLength)
            .IsRequired();

        builder.Property(e => e.SourceLotId)
            .HasColumnName("source_lot_id");

        builder.HasOne<QuotaLot>()
            .WithMany()
            .HasForeignKey(e => e.SourceLotId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Property(e => e.TargetLotId)
            .HasColumnName("target_lot_id");

        builder.HasOne<QuotaLot>()
            .WithMany()
            .HasForeignKey(e => e.TargetLotId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Property(e => e.PartnerId)
            .HasColumnName("partner_id");

        builder.HasOne<Partner>()
            .WithMany()
            .HasForeignKey(e => e.PartnerId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Property(e => e.Quantity)
            .HasColumnName("quantity")
            .IsRequired();

        builder.Property(e => e.UnitValue)
            .HasColumnName("unit_value")
            .HasPrecision(18, 4);

        builder.Property(e => e.ReferenceType)
            .HasColumnName("reference_type")
            .HasMaxLength(CapTableLedgerEntry.MaxReferenceTypeLength)
            .IsRequired();

        builder.Property(e => e.ReferenceId)
            .HasColumnName("reference_id");

        builder.Property(e => e.Notes)
            .HasColumnName("notes")
            .HasMaxLength(CapTableLedgerEntry.MaxNotesLength);

        builder.Property(e => e.TotalAuthorizedBefore)
            .HasColumnName("total_authorized_before")
            .IsRequired();

        builder.Property(e => e.InTreasuryBefore)
            .HasColumnName("in_treasury_before")
            .IsRequired();

        builder.Property(e => e.DistributedBefore)
            .HasColumnName("distributed_before")
            .IsRequired();

        builder.Property(e => e.TotalAuthorizedAfter)
            .HasColumnName("total_authorized_after")
            .IsRequired();

        builder.Property(e => e.InTreasuryAfter)
            .HasColumnName("in_treasury_after")
            .IsRequired();

        builder.Property(e => e.DistributedAfter)
            .HasColumnName("distributed_after")
            .IsRequired();

        builder.HasIndex(e => new { e.OccurredAt, e.SequenceNumber })
            .IsDescending(true, true)
            .HasDatabaseName("ix_cap_table_ledger_occurred_seq");

        builder.HasIndex(e => new { e.EventType, e.OccurredAt })
            .IsDescending(false, true)
            .HasDatabaseName("ix_cap_table_ledger_event_type_occurred");

        builder.HasIndex(e => new { e.PartnerId, e.OccurredAt })
            .IsDescending(false, true)
            .HasDatabaseName("ix_cap_table_ledger_partner_occurred");

        builder.HasIndex(e => new { e.ReferenceType, e.ReferenceId })
            .HasDatabaseName("ix_cap_table_ledger_reference");
    }
}
