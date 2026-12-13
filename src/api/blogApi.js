import api from "./axios";

export const getAllBlogs = () => api.get("/blogs");
export const getBlogById = (id) => api.get(`/blogs/${id}`);
export const createBlog = (data) => api.post("/blogs", data);
export const updateBlog = (id, data) => api.put(`/blogs/${id}`, data);

// Sharing edit access by email (like Google Docs)
export const getBlogAccess = (id) => api.get(`/blogs/${id}/access`);
export const getBlogPeople = (id) => api.get(`/blogs/${id}/permissions`);
export const inviteEditor = (id, email) =>
  api.post(`/blogs/${id}/permissions`, { email, appUrl: window.location.origin });
export const resendInvite = (id, pid) =>
  api.post(`/blogs/${id}/permissions/${pid}/resend`, { appUrl: window.location.origin });
export const removeEditor = (id, pid) => api.delete(`/blogs/${id}/permissions/${pid}`);
export const getSharedWithMe = () => api.get("/blogs/shared-with-me");
export const getInvite = (token) => api.get(`/invites/${encodeURIComponent(token)}`);
export const acceptInvite = (token) => api.post(`/invites/${encodeURIComponent(token)}/accept`);
export const declineInvite = (token) => api.post(`/invites/${encodeURIComponent(token)}/decline`);
