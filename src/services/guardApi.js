
import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:5000/api",
});

export const guardApi = {
  // Dashboard and QR functionality
  getDashboard: () => API.get("/guard/dashboard"),
  verifyQR: (code) => API.post("/guard/verify-qr", { qr: code }),

  // Visitor functionality
  getVisitors: () => API.get("/visitors"),

  // Entry and Exit Logs
  entryLogs: () => API.get("/visitors?logType=entry"),
  exitLogs: () => API.get("/visitors?logType=exit"),

  // Record visitor entry and exit
  recordEntry: (id) => API.patch(`/visitors/${id}/entry`),
  recordExit: (id) => API.patch(`/visitors/${id}/exit`),

  // Search visitor
  searchVisitor: (phone) =>
    API.get(`/visitors?search=${encodeURIComponent(phone)}`),

  // Unannounced visitor requests
  getRequests: () => API.get("/visitor_requests/guard"),

  getRequest: (requestId) =>
    API.get(`/visitor_requests/${requestId}`),

  createVisitor: (data) =>
    API.post("/visitor_requests/create", data),

  updateRequestStatus: (requestId, status) =>
    API.patch(`/visitor_requests/${requestId}/status`, { status }),

  recordRequestEntry: (requestId) =>
    API.patch(`/visitor_requests/${requestId}/entry`),

  recordRequestExit: (requestId) =>
    API.patch(`/visitor_requests/${requestId}/exit`),

  deleteRequest: (requestId) =>
    API.delete(`/visitor_requests/${requestId}`),
};
