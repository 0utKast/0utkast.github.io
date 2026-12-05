(() => {
  // Pega aquí la URL de tu Cloudflare Worker tras ejecutar `npm run deploy`
  // Ejemplo: "https://outkast-community.<tu-subdominio>.workers.dev"
  window.OUTKAST_COMMUNITY_CONFIG = {
    apiBase: "https://outkast-community.outkast-community-worker.workers.dev",
  };

  window.getOutkastApiBase = function getOutkastApiBase() {
    const cfg = window.OUTKAST_COMMUNITY_CONFIG || {};
    const custom = String(cfg.apiBase || "").trim().replace(/\/+$/, "");
    if (custom) return custom;
    const host = (window.location && window.location.hostname) || "";
    if (host === "localhost" || host === "127.0.0.1") {
      return "http://127.0.0.1:8787";
    }
    return "";
  };
})();
