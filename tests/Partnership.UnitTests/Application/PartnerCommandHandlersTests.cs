using NSubstitute;
using Partnership.Application.Common.Exceptions;
using Partnership.Application.Partners.Commands.CreatePartner;
using Partnership.Application.Partners.Commands.DeletePartner;
using Partnership.Application.Partners.Commands.UpdatePartner;
using Partnership.Application.Partners.Ports;
using Partnership.Domain.Common;
using Partnership.Domain.Partners;
using Partnership.Domain.People;
using Partnership.Domain.ValueObjects;
using Partnership.UnitTests.Builders;
using Shouldly;
using Xunit;

namespace Partnership.UnitTests.Application;

public sealed class PartnerCommandHandlersTests
{
    [Fact]
    public async Task CreatePartnerCommandHandler_ShouldPromoteRegisteredPersonAndGrantPartnerRole()
    {
        var person = PartnerBuilder.Default().WithName("Acme Logistics").WithTaxId("12.345.678/0001-99").WithEmail("ops@acme.com").BuildPerson();
        var userId = Guid.NewGuid();
        var repository = Substitute.For<IPartnerRepository>();
        repository.GetPersonByIdAsync(person.Id, Arg.Any<CancellationToken>())
            .Returns(new RegisteredPersonAccount(person, userId));
        repository.ExistsByUserIdAsync(userId, Arg.Any<CancellationToken>()).Returns(false);

        var handler = new CreatePartnerCommandHandler(repository, TimeProvider.System);
        var command = new CreatePartnerCommand(
            person.Id,
            PartnerTier.Gold,
            PartnerStatus.Pending);

        var dto = await handler.HandleAsync(command, CancellationToken.None);

        dto.Name.ShouldBe("Acme Logistics");
        dto.TaxId.ShouldBe("12345678000199");
        dto.Email.ShouldBe("ops@acme.com");
        dto.Tier.ShouldBe(PartnerTier.Gold);
        dto.Status.ShouldBe(PartnerStatus.Pending);
        dto.UserId.ShouldBe(userId);
        dto.PersonId.ShouldBe(person.Id);
        repository.Received(1).Add(Arg.Any<Partner>());
        await repository.Received(1).GrantPartnerRoleAsync(userId, CancellationToken.None);
        await repository.Received(1).SaveChangesAsync(CancellationToken.None);
    }

    [Fact]
    public async Task CreatePartnerCommandHandler_ShouldThrowConflict_WhenPersonIsAlreadyPartner()
    {
        var person = PartnerBuilder.Default().BuildPerson();
        var userId = Guid.NewGuid();
        var repository = Substitute.For<IPartnerRepository>();
        repository.GetPersonByIdAsync(person.Id, Arg.Any<CancellationToken>())
            .Returns(new RegisteredPersonAccount(person, userId));
        repository.ExistsByUserIdAsync(userId, Arg.Any<CancellationToken>()).Returns(true);

        var handler = new CreatePartnerCommandHandler(repository, TimeProvider.System);
        var command = new CreatePartnerCommand(person.Id, PartnerTier.Bronze);

        var ex = await Should.ThrowAsync<PartnerConflictException>(
            () => handler.HandleAsync(command, CancellationToken.None));

        ex.Message.ShouldContain("already registered as an active partner");
        repository.DidNotReceiveWithAnyArgs().Add(default!);
    }

    [Fact]
    public async Task CreatePartnerCommandHandler_ShouldThrowDomainException_WhenPersonNotFound()
    {
        var repository = Substitute.For<IPartnerRepository>();
        repository.GetPersonByIdAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns((RegisteredPersonAccount?)null);

        var handler = new CreatePartnerCommandHandler(repository, TimeProvider.System);

        var ex = await Should.ThrowAsync<DomainException>(
            () => handler.HandleAsync(new CreatePartnerCommand(Guid.NewGuid(), PartnerTier.Bronze), CancellationToken.None));

        ex.Code.ShouldBe("partner.person_not_found");
    }

    [Fact]
    public async Task UpdatePartnerCommandHandler_ShouldReturnNull_WhenPartnerDoesNotExist()
    {
        var repository = Substitute.For<IPartnerRepository>();
        repository.GetByIdAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Partner?)null);

        var handler = new UpdatePartnerCommandHandler(repository, TimeProvider.System);
        var command = new UpdatePartnerCommand(Guid.NewGuid(), "Acme", "12345678", "ops@acme.com", PartnerTier.Silver, PartnerStatus.Active);

        var result = await handler.HandleAsync(command, CancellationToken.None);

        result.ShouldBeNull();
        await repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task UpdatePartnerCommandHandler_ShouldThrowDomainException_OnInvalidStatusTransition()
    {
        var builder = PartnerBuilder.Default().WithStatus(PartnerStatus.Active);
        var existing = builder.Build();
        var person = builder.BuildPerson();
        var repository = Substitute.For<IPartnerRepository>();
        repository.GetByIdAsync(existing.Id, Arg.Any<CancellationToken>()).Returns(existing);
        repository.GetPersonByPartnerIdAsync(existing.Id, Arg.Any<CancellationToken>()).Returns(person);
        repository
            .FindPersonConflictAsync(Arg.Any<TaxId>(), Arg.Any<Email>(), person.Id, Arg.Any<CancellationToken>())
            .Returns((PartnerConflictInfo?)null);

        var handler = new UpdatePartnerCommandHandler(repository, TimeProvider.System);
        var command = new UpdatePartnerCommand(
            existing.Id,
            person.Name,
            person.TaxId.Value,
            person.Email.Value,
            existing.Tier,
            PartnerStatus.Pending);

        var ex = await Should.ThrowAsync<DomainException>(
            () => handler.HandleAsync(command, CancellationToken.None));

        ex.Code.ShouldBe("partner.invalid_status_transition");
        await repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task DeletePartnerCommandHandler_ShouldSoftDeleteAndSave_WhenPartnerExists()
    {
        var existing = PartnerBuilder.Default().Build();
        var repository = Substitute.For<IPartnerRepository>();
        repository.GetByIdAsync(existing.Id, Arg.Any<CancellationToken>()).Returns(existing);

        var handler = new DeletePartnerCommandHandler(repository, TimeProvider.System);

        var deleted = await handler.HandleAsync(new DeletePartnerCommand(existing.Id), CancellationToken.None);

        deleted.ShouldBeTrue();
        existing.IsDeleted.ShouldBeTrue();
        await repository.Received(1).RevokePartnerRoleAsync(existing.UserId, CancellationToken.None);
        await repository.Received(1).SaveChangesAsync(CancellationToken.None);
    }
}
