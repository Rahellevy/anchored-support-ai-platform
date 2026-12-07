using anchored.Models;
using anchored.Services;
using MatchType = anchored.Models.MatchType;

namespace anchored.Tests;

/// <summary>The parts of RedFlagMatcher that don't need a database or OpenAI.</summary>
public class RedFlagMatcherTests
{
    // ----- Validate: what the admin Rules page is allowed to save -----

    [Test]
    public void Validate_AcceptsAnOrdinaryPhrase() =>
        Assert.That(RedFlagMatcher.Validate("end it all", MatchType.Phrase), Is.Null);

    [Test]
    public void Validate_AcceptsAPhraseWithRegexCharacters()
    {
        // Phrases are escaped, so "?" or "(" are just text, not regex syntax
        Assert.That(RedFlagMatcher.Validate("why bother?", MatchType.Phrase), Is.Null);
        Assert.That(RedFlagMatcher.Validate("(no way out", MatchType.Phrase), Is.Null);
    }

    [TestCase("")]
    [TestCase("   ")]
    public void Validate_RejectsABlankPhrase(string pattern) =>
        Assert.That(RedFlagMatcher.Validate(pattern, MatchType.Phrase), Is.Not.Null);

    [Test]
    public void Validate_RejectsABlankAiRule() =>
        Assert.That(RedFlagMatcher.Validate("  ", MatchType.Llm), Is.EqualTo("Describe what the rule should catch"));

    [Test]
    public void Validate_AcceptsADescribedAiRule() =>
        Assert.That(RedFlagMatcher.Validate("Talks about wanting to hurt themselves", MatchType.Llm), Is.Null);

    // ----- BuildRegex: how phrase rules match patient messages -----

    [TestCase("I just want to end it all", ExpectedResult = true)]
    [TestCase("I JUST WANT TO END IT ALL", ExpectedResult = true)] // case-insensitive
    [TestCase("end it all.", ExpectedResult = true)] // punctuation after the phrase
    [TestCase("\"end it all\" is what they said", ExpectedResult = true)]
    [TestCase("I want to end it", ExpectedResult = false)] // only part of the phrase
    public bool PhraseMatchesWholePhrase(string message) =>
        RedFlagMatcher.BuildRegex("end it all").IsMatch(message);

    [TestCase("I don't want to kill time today", ExpectedResult = true)]
    [TestCase("my cooking skills are improving", ExpectedResult = false)] // "kill" inside "skills"
    [TestCase("that killer workout", ExpectedResult = false)] // "kill" inside "killer"
    public bool PhraseDoesNotMatchInsideOtherWords(string message) =>
        RedFlagMatcher.BuildRegex("kill").IsMatch(message);

    [Test]
    public void PhraseTreatsRegexCharactersLiterally()
    {
        var regex = RedFlagMatcher.BuildRegex("why bother?");

        Assert.That(regex.IsMatch("honestly, why bother?"), Is.True);
        Assert.That(regex.IsMatch("why bothe"), Is.False); // "?" is not "optional r"
    }
}
