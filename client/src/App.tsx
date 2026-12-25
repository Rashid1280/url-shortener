import { useState } from "react";
import type { SubmitEvent } from "react";
import ShortenForm from "./ShortenForm";
import { shortenUrl, getStats } from "./api";
import type { ShortenPayload, ShortenResponse, StatsResponse } from "./api";
import StatsCheck from "./StatsCheck";

const API_URL = import.meta.env.VITE_API_URL;

function App() {
  const [url, setUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [minutes, setMinutes] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ShortenResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const [statsCode, setStatsCode] = useState("");
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [stats, setStats] = useState<StatsResponse | null>(null);

  const shortUrl = result ? `${API_URL}/${result.code}` : "";

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    setCopied(false);
    const payload: ShortenPayload = { url };
    if (alias.trim()) {
      payload.alias = alias.trim();
    }
    if (minutes !== "") {
      payload.expiresInMinutes = Number(minutes);
    }
    try {
      const data = await shortenUrl(payload);
      setResult(data);
      setUrl("");
      setAlias("");
      setMinutes("");
      setShowAdvanced(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch (err) {
      console.error(err);
      setError("Could not copy. Please copy the link manually.");
    }
  }

  async function handleCheck(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatsError(null);
    setStatsLoading(true);
    setStats(null);
    try {
      const data = await getStats(statsCode.trim());
      setStats(data);
      setStatsCode("");
    } catch (err) {
      setStatsError(
        err instanceof Error ? err.message : "Something went wrong",
      );
    } finally {
      setStatsLoading(false);
    }
  }

  return (
    <>
      <header className="topbar">
        <span className="logo">
          SHORT<span>IE</span>
        </span>
      </header>
      <ShortenForm
        url={url}
        setUrl={setUrl}
        alias={alias}
        setAlias={setAlias}
        minutes={minutes}
        setMinutes={setMinutes}
        showAdvanced={showAdvanced}
        setShowAdvanced={setShowAdvanced}
        loading={loading}
        error={error}
        result={result}
        shortUrl={shortUrl}
        onSubmit={handleSubmit}
        copied={copied}
        onCopy={handleCopy}
      />
      <StatsCheck
        code={statsCode}
        setCode={setStatsCode}
        loading={statsLoading}
        error={statsError}
        stats={stats}
        onCheck={handleCheck}
      />
    </>
  );
}

export default App;
