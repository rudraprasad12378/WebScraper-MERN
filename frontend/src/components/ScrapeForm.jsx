import { useState } from "react";
import api, { getApiErrorMessage } from "../api/axios";

export default function ScrapeForm({ onScraped }) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      setError("Please enter a valid website URL.");
      return;
    }

    setLoading(true);
    try {
      const response = await api.post("/api/scraper/scrape", { url: trimmedUrl });
      const scrapedRecord = response.data.data;
      setSuccess(`Successfully scraped "${scrapedRecord.title || scrapedRecord.url}".`);
      setUrl("");
      if (onScraped) {
        onScraped(scrapedRecord);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to scrape website."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="card" aria-labelledby="scrape-form-heading">
      <div className="card-header">
        <div>
          <h2 id="scrape-form-heading" className="card-title">
            Scrape a Website
          </h2>
          <p className="card-subtitle">
            Enter a public HTTP or HTTPS URL to extract its title, metadata, headings, links, and images.
          </p>
        </div>
      </div>

      <form className="scrape-form" onSubmit={handleSubmit}>
        <div className="scrape-input-group">
          <label htmlFor="scrape-url" className="sr-only">
            Website URL
          </label>
          <input
            id="scrape-url"
            name="url"
            type="url"
            className="input"
            placeholder="https://example.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            spellCheck={false}
            enterKeyHint="go"
            required
            disabled={loading}
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? "Scraping..." : "Scrape Website"}
          </button>
        </div>

        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="alert alert-success" role="status">
            {success}
          </p>
        )}
      </form>
    </section>
  );
}
