using anchored.Helpers;

namespace anchored.Tests;

/// <summary>How knowledge-base documents are split before they're embedded.</summary>
public class TextChunkerTests
{
    [Test]
    public void EmptyText_GivesNoChunks() => Assert.That(TextChunker.Chunk(""), Is.Empty);

    [Test]
    public void ShortText_IsOneChunk()
    {
        var chunks = TextChunker.Chunk("Office hours are 9 to 5.\n\nCall the front desk to reschedule.").ToList();

        Assert.That(chunks, Has.Count.EqualTo(1));
        Assert.That(chunks[0], Does.Contain("Office hours").And.Contain("front desk"));
    }

    [Test]
    public void LongText_IsSplitOnParagraphs_WithOverlap()
    {
        var first = new string('a', 30);
        var second = new string('b', 30);

        var chunks = TextChunker.Chunk($"{first}\n\n{second}", maxChars: 50, overlap: 10).ToList();

        Assert.That(chunks, Has.Count.EqualTo(2));
        Assert.That(chunks[0], Does.Contain(first).And.Not.Contain("b"));
        Assert.That(chunks[1], Does.Contain(second));
        // The second chunk starts with the last 10 characters of the first, so context carries over
        Assert.That(chunks[1], Does.StartWith(chunks[0][^10..]));
    }

    [Test]
    public void WindowsLineEndings_StillSplitParagraphs()
    {
        var chunks = TextChunker
            .Chunk($"{new string('a', 30)}\r\n\r\n{new string('b', 30)}", maxChars: 50, overlap: 0)
            .ToList();

        Assert.That(chunks, Has.Count.EqualTo(2));
    }

    [Test]
    public void EachParagraphAppearsInTheOutput()
    {
        var paragraphs = Enumerable.Range(1, 20).Select(i => $"Paragraph {i} " + new string('x', 200)).ToList();

        var all = string.Concat(TextChunker.Chunk(string.Join("\n\n", paragraphs), maxChars: 1000, overlap: 100));

        Assert.That(paragraphs, Has.All.Matches<string>(p => all.Contains(p)));
    }
}
