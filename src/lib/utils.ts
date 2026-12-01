import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_URL || "http://localhost:5000/api")
    .trim()
    .replace(/\/+$/, "");

  if (typeof window !== "undefined") {
    const pageHost = window.location.hostname;
    const isPageLocal =
      pageHost === "localhost" || pageHost === "127.0.0.1" || pageHost === "[::1]";
    const isApiLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configured);
    if (!isPageLocal && isApiLocal) {
      return "/api";
    }
  }

  return configured;
}

export function resolveImageUrl(filePath?: string | null): string {
  if (!filePath) return "/images/hero-bouquet.png";
  if (
    filePath.startsWith("http://") ||
    filePath.startsWith("https://") ||
    filePath.startsWith("data:")
  ) {
    return filePath;
  }
  if (filePath.startsWith("/uploads")) {
    const apiBase = getApiBaseUrl().replace(/\/api\/?$/, "");
    return `${apiBase}${filePath}`;
  }
  return filePath;
}

export function navigateBack(
  navigate: (to: any, options?: { replace?: boolean }) => void,
  fallback = "/"
) {
  const historyIdx =
    window.history.state && typeof window.history.state.idx === "number"
      ? window.history.state.idx
      : 0;
  if (historyIdx > 0) {
    navigate(-1);
  } else {
    navigate(fallback, { replace: true });
  }
}
