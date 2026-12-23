import type { SubmitEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { ShortenResponse } from "./api";

interface ShortenFormProps {
  url: string;
  setUrl: (value: string) => void;
  alias: string;
  setAlias: (value: string) => void;
  minutes: string;
  setMinutes: (value: string) => void;
  showAdvanced: boolean;
  setShowAdvanced: (value: boolean) => void;
  loading: boolean;
  error: string | null;
  result: ShortenResponse | null;
  shortUrl: string;
  onSubmit: (e: SubmitEvent<HTMLFormElement>) => void;
  copied: boolean;
  onCopy: () => void;
}
export default function ShortenForm({
  url,
  setUrl,
  alias,
  setAlias,
  minutes,
  setMinutes,
  showAdvanced,
  setShowAdvanced,
  loading,
  error,
  result,
  shortUrl,
  onSubmit,
  copied,
  onCopy,
}: ShortenFormProps) {
  return (
    <main className="band">
      <h1>Make long links short</h1>
      <p>Paste a long link, get a short one.</p>

      <form className="shorten-form" onSubmit={onSubmit}>
        <input
          type="url"
          required
          aria-label="Long URL to shorten"
          placeholder="https://example.com/very/long/link"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />

        <button
          type="button"
          className="link-btn"
          onClick={() => setShowAdvanced(!showAdvanced)}
        >
          {showAdvanced ? "Hide" : "Show"} advanced options
        </button>

        {showAdvanced && (
          <div className="advanced">
            <input
              type="text"
              aria-label="Custom alias (optional)"
              placeholder="Custom alias (5-15 letters, numbers, hyphens)"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
            />
            <input
              type="number"
              min="1"
              aria-label="Expiry in minutes (optional)"
              placeholder="Expires in (minutes)"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
          </div>
        )}

        <button type="submit" disabled={loading}>
          {loading ? "Shortening..." : "Shorten"}
        </button>
      </form>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {result && (
        <div className="result">
          <div className="result-info">
            <p className="label">Your short link</p>
            <a
              className="short-link"
              href={shortUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {shortUrl}
            </a>
            <button type="button" onClick={onCopy}>
              {copied ? "Copied!" : "Copy link"}
            </button>
            {result.expiresAt && (
              <p>Expires: {new Date(result.expiresAt).toLocaleString()}</p>
            )}
          </div>
          <div className="qr">
            <QRCodeSVG value={shortUrl} size={180} />{" "}
          </div>
        </div>
      )}
    </main>
  );
}
