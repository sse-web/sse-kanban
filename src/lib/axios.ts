import axiosInstance from "axios";

const serverBaseUrl = (
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") ||
  "http://localhost:3000"
).replace(/\/+$/, "");

const axios = axiosInstance.create({
  baseURL: typeof window !== "undefined" ? "" : serverBaseUrl,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

export default axios;
