import axios from "axios";

// In production (Vercel), VITE_API_URL points to Fly.io backend.
// In dev, falls back to "/api" which Vite proxies to localhost:8000.
const BASE = import.meta.env.VITE_API_URL ?? "/api";
const api = axios.create({ baseURL: BASE });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export const authApi = {
  login: (email: string, password: string) =>
    api.post("/auth/login", { email, password }).then((r) => r.data),
  me: () => api.get("/auth/me").then((r) => r.data),
};

export const briefsApi = {
  list: () => api.get("/briefs").then((r) => r.data),
  get: (id: string) => api.get(`/briefs/${id}`).then((r) => r.data),
  create: (data: unknown) => api.post("/briefs", data).then((r) => r.data),
};

export const campaignsApi = {
  list: () => api.get("/campaigns").then((r) => r.data),
  get: (id: string) => api.get(`/campaigns/${id}`).then((r) => r.data),
  fromBrief: (briefId: string) =>
    api.post(`/campaigns/from-brief/${briefId}`).then((r) => r.data),
  updateOption: (campaignId: string, optionId: string, data: unknown) =>
    api.patch(`/campaigns/${campaignId}/options/${optionId}`, data).then((r) => r.data),
  approveRecommendations: (id: string) =>
    api.post(`/campaigns/${id}/approve-recommendations`).then((r) => r.data),
  generateDrafts: (id: string) =>
    api.post(`/campaigns/${id}/generate-drafts`).then((r) => r.data),
  launch: (id: string) => api.post(`/campaigns/${id}/launch`).then((r) => r.data),
};

export const assetsApi = {
  get: (id: string) => api.get(`/assets/${id}`).then((r) => r.data),
  edit: (id: string, content: unknown) =>
    api.patch(`/assets/${id}`, { content }).then((r) => r.data),
  approve: (id: string) => api.post(`/assets/${id}/approve`).then((r) => r.data),
  reject: (id: string) => api.post(`/assets/${id}/reject`).then((r) => r.data),
  regenerate: (id: string) => api.post(`/assets/${id}/regenerate`).then((r) => r.data),
};

export const auditApi = {
  list: (params?: { entity_type?: string; entity_id?: string; limit?: number }) =>
    api.get("/audit", { params }).then((r) => r.data),
};

export const chatApi = {
  send: (message: string, campaignId?: string, history?: unknown[]) =>
    api
      .post("/chat", { message, campaign_id: campaignId, history: history ?? [] })
      .then((r) => r.data),
};

export default api;
