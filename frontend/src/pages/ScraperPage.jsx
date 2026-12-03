import { useState } from "react";
import { Link } from "react-router-dom";
import api, { getApiErrorMessage } from "../api/axios";
import ResultViewer from "../components/ResultViewer";
import ScrapeForm from "../components/ScrapeForm";

export default function ScraperPage() {
  const [latestRecord, setLatestRecord] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");

  const handleScraped = (record) => {
    setLatestRecord(record);
    setStatusMessage("");
    setError("");
  };

  const handleDelete = async (id) => {
    setError("");
    setDeleting(true);
    try {
      await api.delete(`/api/scraper/${id}`);
      setLatestRecord(null);
      setStatusMessage("Scraped record deleted.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to delete scraped record."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Website Scraper</h1>
          <p className="page-subtitle">
            Fetch live HTML from any public webpage and save structured metadata to your account.
          </p>
        </div>
        {latestRecord && (
          <Link to={`/results/${latestRecord._id}`} className="btn btn-secondary">
            Open Dedicated Results View
          </Link>
        )}
      </div>

      <ScrapeForm onScraped={handleScraped} />

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      {statusMessage && (
        <p className="alert alert-success" role="status">
          {statusMessage}
        </p>
      )}

      {latestRecord && (
        <ResultViewer
          record={latestRecord}
          onDelete={handleDelete}
          deleting={deleting}
        />
      )}
    </div>
  );
}
