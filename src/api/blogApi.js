import api from "./axios";

export const getAllBlogs = () => api.get("/blogs");
export const getBlogById = (id) => api.get(`/blogs/${id}`);
export const createBlog = (data) => api.post("/blogs", data);
export const updateBlog = (id, data) => api.put(`/blogs/${id}`, data);

// Sharing, private posts and edit requests (like Google Docs)
const link = () => ({ appUrl: window.location.origin });
export const getBlogAccess = (id) => api.get(`/blogs/${id}/access`);
export const updateBlogSettings = (id, settings) => api.patch(`/blogs/${id}/settings`, settings);
export const getBlogPeople = (id) => api.get(`/blogs/${id}/permissions`);
export const addPerson = (id, email, role) => api.post(`/blogs/${id}/permissions`, { email, role, ...link() });
export const removePerson = (id, pid) => api.delete(`/blogs/${id}/permissions/${pid}`);
export const requestEdit = (id) => api.post(`/blogs/${id}/edit-requests`, link());
export const answerRequestById = (id, pid, approve) =>
  api.post(`/blogs/${id}/permissions/${pid}/${approve ? "approve" : "decline"}`, link());
export const getEditRequest = (token) => api.get(`/requests/${encodeURIComponent(token)}`);
export const answerEditRequest = (token, approve) =>
  api.post(`/requests/${encodeURIComponent(token)}/${approve ? "approve" : "decline"}`, link());
export const getSharedWithMe = () => api.get("/blogs/shared-with-me");
export const getInvite = (token) => api.get(`/invites/${encodeURIComponent(token)}`);
export const acceptInvite = (token) => api.post(`/invites/${encodeURIComponent(token)}/accept`);
export const declineInvite = (token) => api.post(`/invites/${encodeURIComponent(token)}/decline`);
