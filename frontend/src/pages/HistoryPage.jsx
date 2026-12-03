import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import api, { getApiErrorMessage } from "../api/axios";
import HistoryTable from "../components/HistoryTable";

export default function HistoryPage() {
  const location = useLocation();
  const [records, setRecords] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice || "");

  useEffect(() => {
    let active = true;
    api
      .get("/api/scraper/history")
      .then((res) => {
        if (active) {
          setRecords(res.data.data || []);
        }
      })
      .catch((err) => {
        if (active) {
          setError(getApiErrorMessage(err, "Failed to load scraping history."));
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
  }, []);

  const filteredRecords = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return records;
    return records.filter(
      (item) =>
        (item.title || "").toLowerCase().includes(query) ||
        (item.url || "").toLowerCase().includes(query)
    );
  }, [records, searchTerm]);

  const handleDelete = async (id) => {
    setError("");
    setNotice("");
    setDeletingId(id);

    try {
      const response = await api.delete(`/api/scraper/${id}`);
      setRecords((prev) => prev.filter((item) => item._id !== id));
      setNotice(response.data?.message || "Scraped record deleted successfully.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to delete record."));
    } finally {
      setDeletingId("");
    }
  };

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>Scraping History</h1>
          <p className="page-subtitle">
            Browse, inspect, and manage all websites scraped with your account.
          </p>
        </div>
        <Link to="/scraper" className="btn btn-primary">
          Scrape New URL
        </Link>
      </div>

      {notice && (
        <p className="alert alert-success" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}

      <section className="card">
        <div className="history-toolbar">
          <div className="search-field">
            <label htmlFor="history-search" className="sr-only">
              Filter scraping history
            </label>
            <input
              id="history-search"
              type="search"
              className="input"
              placeholder="Filter by title or URL..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <span className="record-count">
            Showing {filteredRecords.length} of {records.length} records
          </span>
        </div>

        {loading ? (
          <div className="inline-loader" role="status">
            Loading scraping history...
          </div>
        ) : (
          <HistoryTable
            records={filteredRecords}
            onDelete={handleDelete}
            deletingId={deletingId}
            caption="Complete user scraping history"
          />
        )}
      </section>
    </div>
  );
}
