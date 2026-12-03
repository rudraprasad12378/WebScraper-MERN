import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api, { getApiErrorMessage } from "../api/axios";
import HistoryTable from "../components/HistoryTable";
import ScrapeForm from "../components/ScrapeForm";
import { useAuth } from "../context/AuthContext";

export default function DashboardPage() {
  const { user } = useAuth();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [lastScrapedId, setLastScrapedId] = useState("");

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
          setError(getApiErrorMessage(err, "Failed to load dashboard data."));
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

  const stats = useMemo(() => {
    let totalLinks = 0;
    let totalImages = 0;
    let totalHeadings = 0;

    for (const item of records) {
      totalLinks += item.links?.length || 0;
      totalImages += item.images?.length || 0;
      totalHeadings +=
        (item.headings?.h1?.length || 0) +
        (item.headings?.h2?.length || 0) +
        (item.headings?.h3?.length || 0);
    }

    return {
      totalScrapes: records.length,
      totalLinks,
      totalImages,
      totalHeadings
    };
  }, [records]);

  const handleScraped = (newRecord) => {
    setRecords((prev) => [newRecord, ...prev]);
    setLastScrapedId(newRecord._id);
  };

  const handleDelete = async (id) => {
    setError("");
    setDeletingId(id);
    try {
      await api.delete(`/api/scraper/${id}`);
      setRecords((prev) => prev.filter((item) => item._id !== id));
      if (lastScrapedId === id) {
        setLastScrapedId("");
      }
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
          <h1>Welcome back, {user?.name}</h1>
          <p className="page-subtitle">
            Monitor your scraping activity and launch new extractions.
          </p>
        </div>
        <Link to="/history" className="btn btn-secondary">
          Full History
        </Link>
      </div>

      <section className="stats-grid" aria-label="Dashboard statistics">
        <div className="stat-card">
          <span className="stat-label">Total Scrapes</span>
          <strong className="stat-value">{loading ? "—" : stats.totalScrapes}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Headings Extracted</span>
          <strong className="stat-value">{loading ? "—" : stats.totalHeadings}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Links Extracted</span>
          <strong className="stat-value">{loading ? "—" : stats.totalLinks}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Images Extracted</span>
          <strong className="stat-value">{loading ? "—" : stats.totalImages}</strong>
        </div>
      </section>

      <ScrapeForm onScraped={handleScraped} />

      {lastScrapedId && (
        <div className="banner-action">
          <span>Your latest scrape is ready to inspect in detail.</span>
          <Link to={`/results/${lastScrapedId}`} className="btn btn-primary btn-sm">
            View Scraped Results
          </Link>
        </div>
      )}

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Recent Scraping History</h2>
            <p className="card-subtitle">Your 5 most recent scraped websites</p>
          </div>
          {records.length > 5 && (
            <Link to="/history" className="link-inline">
              View all ({records.length})
            </Link>
          )}
        </div>

        {loading ? (
          <div className="inline-loader" role="status">
            Loading recent records...
          </div>
        ) : (
          <HistoryTable
            records={records.slice(0, 5)}
            onDelete={handleDelete}
            deletingId={deletingId}
            caption="Recent scraping history"
          />
        )}
      </section>
    </div>
  );
}
