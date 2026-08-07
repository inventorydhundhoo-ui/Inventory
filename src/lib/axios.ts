import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://3.6.21.47:8999/api",
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isOnLoginPage = window.location.pathname === "/login";
    const is401 = error.response?.status === 401;

    if (is401 && !isOnLoginPage) {
      window.location.href = "/login";
    }

    return Promise.reject(error);
  }
);