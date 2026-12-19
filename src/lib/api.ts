export const API_BASE = "https://cim.baliyoventures.com/api";

/**
 * GET helper that always skips the browser cache, so every poll sees the
 * latest data (for example right after the admin switches the live session).
 */
export async function getJSON<T>(path: string): Promise<T> {
  const separator = path.includes("?") ? "&" : "?";
  const response = await fetch(`${API_BASE}${path}${separator}_=${Date.now()}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json();
}
