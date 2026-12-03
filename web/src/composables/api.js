// Klien tipis untuk REST API Express (/api)
async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.message || `Permintaan gagal (${res.status})`);
  return body;
}

const qs = (params) => {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== "" && v != null && sp.set(k, v));
  return sp.toString();
};

// Unggah file (multipart): jangan set Content-Type, browser menambahkan boundary sendiri
async function upload(path, file) {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch(`/api${path}`, { method: "POST", body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Unggah gagal (${res.status})`);
  return data;
}

export const api = {
  list: (params) => request(`/documents?${qs(params)}`),
  get: (id) => request(`/documents/${encodeURIComponent(id)}`),
  verify: (id) => request(`/documents/${encodeURIComponent(id)}/verify`, { method: "POST" }),
  approve: (id, kode, password) => request(`/documents/${encodeURIComponent(id)}/approve`, { method: "POST", body: JSON.stringify({ kode, password }) }),
  pratinjauTte: (id, password) => request(`/documents/${encodeURIComponent(id)}/tte`, { method: "POST", body: JSON.stringify({ password }) }),
  cekTte: (kode) => request(`/tte/${encodeURIComponent(kode)}`),
  returnDoc: (id, note) =>
    request(`/documents/${encodeURIComponent(id)}/return`, { method: "POST", body: JSON.stringify({ note }) }),
  uploadStruk: (id, file) => upload(`/documents/${encodeURIComponent(id)}/struk`, file),
  deleteStruk: (id) => request(`/documents/${encodeURIComponent(id)}/struk`, { method: "DELETE" }),
  remove: (ids) => request("/documents", { method: "DELETE", body: JSON.stringify({ ids }) }),
};

export const apiForm = {
  anggaran: (params) => request(`/anggaran?${qs(params)}`),
  create: (body) => request("/documents", { method: "POST", body: JSON.stringify(body) }),
  // Langkah Review: pasangkan foto kuitansi dengan rincian & bandingkan (tidak menyimpan)
  cocokkan: (body) => request("/documents/cocokkan", { method: "POST", body: JSON.stringify(body) }),
  update: (id, body) => request(`/documents/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(body) }),
  submit: (id, alasan = "") =>
    request(`/documents/${encodeURIComponent(id)}/submit`, { method: "POST", body: JSON.stringify({ alasan }) }),
};

export const apiUpload = {
  file: (file) => upload("/uploads", file),
  aiStatus: () => request("/uploads/ai-status"),
  analyze: (url) => request(`/uploads/${encodeURIComponent(String(url).split("/").pop())}/analyze`, { method: "POST" }),
  remove: (url) => request(`/uploads/${encodeURIComponent(String(url).split("/").pop())}`, { method: "DELETE" }),
};

