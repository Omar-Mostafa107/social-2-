import { config } from "dotenv"
import { resolve } from "node:path"

// يحمّل ملف development.env أو production.env حسب قيمة NODE_ENV
const envName = process.env.NODE_ENV || "development"
config({
  path: resolve(`${envName}.env`),
  quiet: true
})

const list = (value = "") => value.split(",").map((item) => item.trim()).filter(Boolean)

export default {
  port: Number(process.env.PORT) || 3000,
  APP_NAME: process.env.APP_NAME || "Social Media",
  // عدد الـ proxies اللي قدام السيرفر (nginx = 1) ، سيبه 0 لو شغال مباشرة
  TRUST_PROXY: Number(process.env.TRUST_PROXY) || 0,
  // عدد الطلبات المسموحة لكل IP في الدقيقة / ولكل 15 دقيقة على مسارات /auth (الفاشلة بس)
  RATE_LIMIT_MAX: Number(process.env.RATE_LIMIT_MAX) || 120,
  AUTH_RATE_LIMIT_MAX: Number(process.env.AUTH_RATE_LIMIT_MAX) || 30,
  DB_URI: process.env.DB_URI,
  SALT: Number(process.env.SALT),
  ENC_KEY: process.env.ENC_KEY,
  ENC_IV_LENGTH: Number(process.env.ENC_IV_LENGTH),
  ENC_ALGO: process.env.ENC_ALGO,
  JWT_ISSUER: "social-media",
  JWT_ACCESS_ADMIN_SECRET: process.env.JWT_ACCESS_ADMIN_SECRET,
  JWT_REFRESH_ADMIN_SECRET: process.env.JWT_REFRESH_ADMIN_SECRET,
  JWT_ACCESS_USER_SECRET: process.env.JWT_ACCESS_USER_SECRET,
  JWT_REFRESH_USER_SECRET: process.env.JWT_REFRESH_USER_SECRET,
  JWT_ACCESS_EXP: Number(process.env.JWT_ACCESS_EXP),
  JWT_REFRESH_EXP: process.env.JWT_REFRESH_EXP,
  GOOGLE_CLIENT_ID: list(process.env.GOOGLE_CLIENT_ID),
  REDIS_URI: process.env.REDIS_URI,
  EMAIL_USER: process.env.EMAIL_USER,
  EMAIL_PASS: process.env.EMAIL_PASS,
  ORIGINS: list(process.env.ORIGINS)
}
