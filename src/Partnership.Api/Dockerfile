# syntax=docker/dockerfile:1

FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Copy solution-level build & central package management files first for better layer caching
COPY Directory.Build.props Directory.Packages.props ./
COPY src/Partnership.Domain/Partnership.Domain.csproj src/Partnership.Domain/
COPY src/Partnership.Application/Partnership.Application.csproj src/Partnership.Application/
COPY src/Partnership.Infrastructure/Partnership.Infrastructure.csproj src/Partnership.Infrastructure/
COPY src/Partnership.Api/Partnership.Api.csproj src/Partnership.Api/

RUN dotnet restore src/Partnership.Api/Partnership.Api.csproj

COPY src/Partnership.Domain/ src/Partnership.Domain/
COPY src/Partnership.Application/ src/Partnership.Application/
COPY src/Partnership.Infrastructure/ src/Partnership.Infrastructure/
COPY src/Partnership.Api/ src/Partnership.Api/

RUN dotnet publish src/Partnership.Api/Partnership.Api.csproj \
    --no-restore \
    --configuration Release \
    --output /app/publish \
    /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:8.0-alpine AS runtime
WORKDIR /app

# Install ICU libs for full globalization support with Npgsql / PostgreSQL
RUN apk add --no-cache icu-libs

ENV DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=false \
    ASPNETCORE_URLS=http://+:8080

COPY --from=build /app/publish .

USER $APP_UID

EXPOSE 8080

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
    CMD wget -qO- http://127.0.0.1:8080/health/live >/dev/null 2>&1 || exit 1

ENTRYPOINT ["dotnet", "Partnership.Api.dll"]
