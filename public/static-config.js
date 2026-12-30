// Default runtime flag for Personal OS Static Local-First Web PWA mode.
// - On Local SQLite (127.0.0.1 / Tailscale) and Cloud Run: stays `false` (zero overhead).
// - On GitHub Pages: `.github/workflows/deploy-pages.yml` overwrites this staged copy to `true`.
// - Also auto-enabled on `*.github.io` hostnames or when `?mode=static` is present in the URL.
window.__PERSONAL_OS_STATIC__ = false;
