using System.Net.Http.Json;
using System.Text.Json;

namespace PortfolioApi.Tests.Support;

/// <summary>Reads API responses with the same JSON settings as the API (camelCase).</summary>
public static class Json
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);

    public static async Task<T> ReadAsync<T>(this HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<T>(Options))!;
}
