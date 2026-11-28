import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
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
    const apiBase = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/api\/?$/, "");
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
