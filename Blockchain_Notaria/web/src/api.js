const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:3001/api";

const sleep = (milliseconds) => new Promise((resolve) => window.setTimeout(resolve, milliseconds));

function retryDelay(response, attempt) {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.min(seconds * 1000, 5000);
    const dateDelay = Date.parse(retryAfter) - Date.now();
    if (Number.isFinite(dateDelay) && dateDelay > 0) return Math.min(dateDelay, 5000);
  }
  return Math.min(300 * (2 ** attempt), 2000);
}

async function request(path, options = {}) {
  const { retry503 = false, ...fetchOptions } = options;
  const headers = {
    ...(fetchOptions.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
    ...fetchOptions.headers,
  };
  const maxRetries = retry503 ? 2 : 0;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    let response;
    try {
      response = await fetch(`${API_URL}${path}`, {
        credentials: "include",
        ...fetchOptions,
        headers,
      });
    } catch (error) {
      if (error instanceof TypeError) {
        throw new Error("Servidor sin conexión. Inicia la API.");
      }
      throw error;
    }
    if (response.status === 204) return null;
    const contentType = response.headers.get("content-type") || "";
    const isJson = contentType.includes("application/json");
    const payload = isJson ? await response.json() : null;

    if (response.status === 503 && attempt < maxRetries && payload?.chainStatus !== "PENDING") {
      await sleep(retryDelay(response, attempt));
      continue;
    }

    if (!response.ok) {
      const error = new Error(payload?.error || `Error de API (${response.status})`);
      error.status = response.status;
      error.retryable = response.status === 503;
      error.requestId = payload?.requestId;
      throw error;
    }

    if (!isJson) return response.blob();
    return payload;
  }
}

export const api = {
  me: () => request("/auth/me"),
  login: (email, password) => request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  logout: () => request("/auth/logout", { method: "POST", body: "{}" }),
  credits: () => request("/blockchain/credits", { retry503: true }),
  documents: (archived = false) => request(`/documents${archived ? "?archived=true" : ""}`),
  archiveDocument: (id) => request(`/documents/${encodeURIComponent(id)}`, { method: "DELETE" }),
  restoreDocument: (id) => request(`/documents/${encodeURIComponent(id)}/restore`, { method: "POST", body: "{}" }),
  document: (id) => request(`/documents/${encodeURIComponent(id)}`),
  compare: (form) => request("/documents/compare", { method: "POST", body: form }),
  register: (form) => request("/documents", { method: "POST", body: form }),
  verify: (id, form) => request(`/documents/${encodeURIComponent(id)}/verify`, { method: "POST", body: form }),
  revise: (id, form) => request(`/documents/${encodeURIComponent(id)}/revisions`, { method: "POST", body: form }),
  anchor: (id) => request(`/documents/${encodeURIComponent(id)}/anchor`, { method: "POST", body: "{}", retry503: true }),
  publicVerify: (id) => request(`/public/verify/${encodeURIComponent(id)}`),
  audit: () => request("/audit"),
  users: () => request("/users"),
  createUser: (user) => request("/users", { method: "POST", body: JSON.stringify(user) }),
  downloadFile: (id) => request(`/documents/${encodeURIComponent(id)}/file`),
  downloadFileWithQr: (id) => request(`/documents/${encodeURIComponent(id)}/file-with-qr`),
  downloadQrPng: (id) => request(`/documents/${encodeURIComponent(id)}/qr.png`),
  downloadQrPdf: (id) => request(`/documents/${encodeURIComponent(id)}/qr.pdf`),
  downloadRevision: (id, version) => request(`/documents/${encodeURIComponent(id)}/revisions/${encodeURIComponent(version)}/file`),
  downloadCertificate: (id) => request(`/documents/${encodeURIComponent(id)}/certificate`),
  health: () => request("/health"),
};

export { API_URL };
