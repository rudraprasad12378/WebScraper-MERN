import { useState } from "react";

function ImageCard({ image }) {
  const [broken, setBroken] = useState(false);

  return (
    <div className="image-card">
      <div className="image-thumb-box">
        {!broken ? (
          <img
            src={image.src}
            alt={image.alt || "Scraped website image"}
            loading="lazy"
            onError={() => setBroken(true)}
          />
        ) : (
          <span className="image-fallback">Preview unavailable</span>
        )}
      </div>
      <div className="image-meta">
        <p className="image-alt">{image.alt || "No alt text"}</p>
        <a
          href={image.src}
          target="_blank"
          rel="noopener noreferrer"
          className="link-inline"
        >
          Open image
        </a>
      </div>
    </div>
  );
}

export default function ResultViewer({ record, onDelete, deleting }) {
  if (!record) return null;

  const h1List = record.headings?.h1 || [];
  const h2List = record.headings?.h2 || [];
  const h3List = record.headings?.h3 || [];
  const links = record.links || [];
  const images = record.images || [];

  const totalHeadings = h1List.length + h2List.length + h3List.length;

  return (
    <div className="results-stack">
      <section className="card">
        <div className="result-overview-top">
          <div>
            <p className="eyebrow">Scraped Page Overview</p>
            <h2 className="result-title">{record.title || "Untitled Page"}</h2>
            <a
              href={record.url}
              target="_blank"
              rel="noopener noreferrer"
              className="result-url"
            >
              {record.url}
            </a>
          </div>
          {onDelete && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => onDelete(record._id)}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete Record"}
            </button>
          )}
        </div>

        <p className="result-description">
          {record.description || "No meta description found on this page."}
        </p>

        <div className="result-badges">
          <span className="badge">Headings: {totalHeadings}</span>
          <span className="badge">Links: {links.length}</span>
          <span className="badge">Images: {images.length}</span>
          <span className="badge">
            Scraped: {new Date(record.scrapedAt).toLocaleString()}
          </span>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h3 className="card-title">Headings ({totalHeadings})</h3>
        </div>
        {totalHeadings === 0 ? (
          <p className="empty-hint">No h1, h2, or h3 headings were found.</p>
        ) : (
          <div className="headings-grid">
            {[
              { tag: "H1", items: h1List },
              { tag: "H2", items: h2List },
              { tag: "H3", items: h3List }
            ].map(({ tag, items }) => (
              <div key={tag} className="heading-group">
                <h4 className="heading-group-title">
                  {tag} ({items.length})
                </h4>
                {items.length === 0 ? (
                  <p className="empty-hint">None</p>
                ) : (
                  <ul className="plain-list">
                    {items.map((text, idx) => (
                      <li key={`${tag}-${idx}`}>{text}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-header">
          <h3 className="card-title">Extracted Links ({links.length})</h3>
        </div>
        {links.length === 0 ? (
          <p className="empty-hint">No HTTP/HTTPS links were found.</p>
        ) : (
          <ul className="links-list">
            {links.map((link, idx) => (
              <li key={`${link.href}-${idx}`} className="link-item">
                <span className="link-text">{link.text || "(No anchor text)"}</span>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-href"
                >
                  {link.href}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <div className="card-header">
          <h3 className="card-title">Extracted Images ({images.length})</h3>
        </div>
        {images.length === 0 ? (
          <p className="empty-hint">No images were found.</p>
        ) : (
          <div className="images-grid">
            {images.map((image, idx) => (
              <ImageCard key={`${image.src}-${idx}`} image={image} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
