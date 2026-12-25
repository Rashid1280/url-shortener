const API_URL = import.meta.env.VITE_API_URL;

// What we send to POST /api/shorten.
export interface ShortenPayload {
  url: string;
  alias?: string;
  expiresInMinutes?: number;
}

// What the server answers to POST /api/shorten.
export interface ShortenResponse {
  code: string;
  expiresAt?: string; // a date as text, only present when an expiry was requested
}

// What the server answers to GET /api/stats/:code.
export interface StatsResponse {
  code: string;
  url: string;
  clicks: number;
  createdAt: string;
  expiresAt: string | null;
}
// The server sends { "error": "..." } when something is wrong.
function getErrorMessage(data: unknown): string | null {
  if (
    typeof data === "object" &&
    data !== null &&
    "error" in data &&
    typeof data.error === "string" &&
    data.error !== ""
  ) {
    return data.error;
  }
  return null;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, options);
  } catch (error) {
    throw new Error("Could not reach the server.", { cause: error });
  }
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 429) {
      const seconds = Number(res.headers.get("Retry-After"));
      throw new Error(
        `Too many requests. Please try again in ${seconds} seconds.`,
      );
    }
    throw new Error(
      getErrorMessage(data) ?? "Something went wrong on our side",
    );
  }
  return data as T;
}

export function shortenUrl(payload: ShortenPayload): Promise<ShortenResponse> {
  return request<ShortenResponse>("/api/shorten", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function getStats(code: string): Promise<StatsResponse> {
  return request<StatsResponse>(`/api/stats/${encodeURIComponent(code)}`);
}
