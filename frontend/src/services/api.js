import axios from "axios";

const backendHost = window.location.hostname;

const API_BASE_URL =
  `http://${backendHost}:5000/api`;

const api = axios.create({
  baseURL: API_BASE_URL,

  headers: {
    "Content-Type": "application/json",
  },

  timeout: 15000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(
      "communication_token"
    );

    if (token) {
      config.headers.Authorization =
        `Bearer ${token}`;
    }

    return config;
  },

  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,

  (error) => {
    if (error.response?.status === 401) {
      const requestUrl =
        error.config?.url || "";

      const isAuthenticationRequest =
        requestUrl.includes("/auth/login") ||
        requestUrl.includes("/auth/register");

      if (!isAuthenticationRequest) {
        localStorage.removeItem(
          "communication_token"
        );

        localStorage.removeItem(
          "communication_user"
        );

        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  }
);

export default api;