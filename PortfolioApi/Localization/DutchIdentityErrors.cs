using Microsoft.AspNetCore.Identity;

namespace PortfolioApi.Localization;

/// <summary>
/// Identity's messages on registering (password rules, an e-mail address that is taken) in Dutch for a Dutch request;
/// in English Identity's own. The code stays the same: it is the key in the 400 answer.
/// </summary>
public class DutchIdentityErrors : IdentityErrorDescriber
{
    private static IdentityError Error(string code, string description) => new() { Code = code, Description = description };

    public override IdentityError DefaultError() => Language.IsDutch
        ? Error(nameof(DefaultError), "Er ging iets mis.") : base.DefaultError();

    public override IdentityError DuplicateEmail(string email) => Language.IsDutch
        ? Error(nameof(DuplicateEmail), $"Er is al een account met het e-mailadres '{email}'.") : base.DuplicateEmail(email);

    public override IdentityError DuplicateUserName(string userName) => Language.IsDutch
        ? Error(nameof(DuplicateUserName), $"De gebruikersnaam '{userName}' is al bezet.") : base.DuplicateUserName(userName);

    public override IdentityError InvalidEmail(string? email) => Language.IsDutch
        ? Error(nameof(InvalidEmail), $"'{email}' is geen geldig e-mailadres.") : base.InvalidEmail(email);

    public override IdentityError InvalidUserName(string? userName) => Language.IsDutch
        ? Error(nameof(InvalidUserName), $"De gebruikersnaam '{userName}' bevat tekens die niet zijn toegestaan.")
        : base.InvalidUserName(userName);

    public override IdentityError PasswordTooShort(int length) => Language.IsDutch
        ? Error(nameof(PasswordTooShort), $"Het wachtwoord moet minstens {length} tekens hebben.") : base.PasswordTooShort(length);

    public override IdentityError PasswordRequiresUniqueChars(int uniqueChars) => Language.IsDutch
        ? Error(nameof(PasswordRequiresUniqueChars), $"Het wachtwoord moet minstens {uniqueChars} verschillende tekens hebben.")
        : base.PasswordRequiresUniqueChars(uniqueChars);

    public override IdentityError PasswordRequiresNonAlphanumeric() => Language.IsDutch
        ? Error(nameof(PasswordRequiresNonAlphanumeric), "Het wachtwoord moet minstens één teken hebben dat geen letter of cijfer is.")
        : base.PasswordRequiresNonAlphanumeric();

    public override IdentityError PasswordRequiresDigit() => Language.IsDutch
        ? Error(nameof(PasswordRequiresDigit), "Het wachtwoord moet minstens één cijfer ('0'-'9') hebben.") : base.PasswordRequiresDigit();

    public override IdentityError PasswordRequiresLower() => Language.IsDutch
        ? Error(nameof(PasswordRequiresLower), "Het wachtwoord moet minstens één kleine letter ('a'-'z') hebben.") : base.PasswordRequiresLower();

    public override IdentityError PasswordRequiresUpper() => Language.IsDutch
        ? Error(nameof(PasswordRequiresUpper), "Het wachtwoord moet minstens één hoofdletter ('A'-'Z') hebben.") : base.PasswordRequiresUpper();
}
