using anchored.Helpers;

namespace anchored.Tests;

/// <summary>Reading uploaded knowledge-base files (plain-text cases; PDF/DOCX need sample files).</summary>
public class TextExtractorTests
{
    private string _path = "";

    [SetUp]
    public void CreateTempFile() => _path = Path.GetTempFileName();

    [TearDown]
    public void DeleteTempFile() => File.Delete(_path);

    [TestCase("notes.txt")]
    [TestCase("NOTES.MD")] // extension check is case-insensitive
    public async Task TextFiles_AreReadAsIs(string fileName)
    {
        await File.WriteAllTextAsync(_path, "Office hours are 9 to 5.");

        var text = await TextExtractor.ExtractAsync(_path, fileName, CancellationToken.None);

        Assert.That(text, Is.EqualTo("Office hours are 9 to 5."));
    }

    [Test]
    public void UnsupportedFileType_Throws() =>
        Assert.ThrowsAsync<NotSupportedException>(() =>
            TextExtractor.ExtractAsync(_path, "malware.exe", CancellationToken.None)
        );

    [Test]
    public async Task FileWithNoText_Throws()
    {
        await File.WriteAllTextAsync(_path, "   \n\n  ");

        Assert.ThrowsAsync<InvalidOperationException>(() =>
            TextExtractor.ExtractAsync(_path, "empty.txt", CancellationToken.None)
        );
    }

    [Test]
    public void SupportedExtensions_MatchWhatTheUploadPageAllows() =>
        Assert.That(TextExtractor.SupportedExtensions, Is.EquivalentTo(new[] { ".txt", ".md", ".pdf", ".docx" }));
}
