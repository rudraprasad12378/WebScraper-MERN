import { Link } from "react-router-dom";

export default function HistoryTable({
  records,
  onDelete,
  deletingId,
  caption = "Scraping history records"
}) {
  if (!records || records.length === 0) {
    return (
      <div className="empty-state">
        <p>No scraped records yet. Submit a URL to see your scraping history here.</p>
      </div>
    );
  }

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={caption}
      className="table-wrapper"
    >
      <table className="history-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Website</th>
            <th scope="col">Headings</th>
            <th scope="col">Links</th>
            <th scope="col">Images</th>
            <th scope="col">Scraped At</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {records.map((item) => {
            const headingsCount =
              (item.headings?.h1?.length || 0) +
              (item.headings?.h2?.length || 0) +
              (item.headings?.h3?.length || 0);
            const isDeleting = deletingId === item._id;

            return (
              <tr key={item._id}>
                <th scope="row" className="cell-site">
                  <div className="site-title">{item.title || "Untitled Page"}</div>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="site-url"
                  >
                    {item.url}
                  </a>
                </th>
                <td>{headingsCount}</td>
                <td>{item.links?.length || 0}</td>
                <td>{item.images?.length || 0}</td>
                <td>{new Date(item.scrapedAt).toLocaleString()}</td>
                <td className="cell-actions">
                  <Link
                    to={`/results/${item._id}`}
                    className="btn btn-secondary btn-sm"
                  >
                    View
                  </Link>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => onDelete(item._id)}
                    disabled={isDeleting}
                  >
                    {isDeleting ? "Deleting..." : "Delete"}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
