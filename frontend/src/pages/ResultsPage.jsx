import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { getApiErrorMessage } from "../api/axios";
import ResultViewer from "../components/ResultViewer";

export default function ResultsPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    const request = id
      ? api.get(`/api/scraper/${id}`).then((res) => res.data.data)
      : api.get("/api/scraper/history").then((res) => res.data.data?.[0] || null);

    request
      .then((data) => {
        if (active) {
          setRecord(data);
        }
      })
      .catch((err) => {
        if (active) {
          setRecord(null);
          setError(getApiErrorMessage(err, "Unable to load scraped results."));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleDelete = async (recordId) => {
    setError("");
    setDeleting(true);
    try {
      await api.delete(`/api/scraper/${recordId}`);
      navigate("/history", {
        replace: true,
        state: { notice: "Scraped record deleted successfully." }
      });
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to delete record."));
      setDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Scraped Results</h1>
          <p className="page-subtitle">
            {id
              ? "Detailed breakdown of the selected scraped webpage."
              : "Showing your most recently scraped webpage."}
          </p>
        </div>
        <div className="header-actions">
          <Link to="/scraper" className="btn btn-primary">
            New Scrape
          </Link>
          <Link to="/history" className="btn btn-secondary">
            All History
          </Link>
        </div>
      </div>

      {loading && (
        <div className="card inline-loader" role="status">
          Loading scraped results...
        </div>
      )}

      {!loading && error && (
        <div className="card">
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        </div>
      )}

      {!loading && !error && !record && (
        <div className="card empty-state">
          <p>No scraped results found yet. Scrape a website first to view its extracted data.</p>
          <Link to="/scraper" className="btn btn-primary">
            Go to Web Scraper
          </Link>
        </div>
      )}

      {!loading && record && (
        <ResultViewer
          record={record}
          onDelete={handleDelete}
          deleting={deleting}
        />
      )}
    </div>
  );
}
