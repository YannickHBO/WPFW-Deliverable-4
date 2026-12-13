# Build: the SDK turns the C# code into files that can run. Build context: the root of the repository.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# First only the project file: as long as the packages stay the same, Docker reuses this step.
COPY PortfolioApi/PortfolioApi.csproj PortfolioApi/
RUN dotnet restore PortfolioApi/PortfolioApi.csproj

COPY PortfolioApi/ PortfolioApi/
RUN dotnet publish PortfolioApi/PortfolioApi.csproj -c Release -o /out --no-restore /p:UseAppHost=false

# Run: only the ASP.NET Core runtime and the published files. Listens on port 8080.
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /out .

# Not as root: a leak in the API then gives no control over the container.
USER $APP_UID
ENTRYPOINT ["dotnet", "PortfolioApi.dll"]
