import express from "express";
import { resolve } from "node:path";
import cors from "cors"
import helmet from "helmet";
import morgan from "morgan"
import { rateLimit } from "express-rate-limit";
import configService from "./config/config.service.js";
import { dbConnect } from "./database/connection.js";
import { errorHandler, NotFoundException } from "./common/index.js";
import { authController, postController, userController } from "./module/index.js";

const app = express()
const port = configService.port
const isProd = process.env.NODE_ENV == "production"

await dbConnect()

if (configService.TRUST_PROXY) {
  app.set("trust proxy", configService.TRUST_PROXY)
}


app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }))

app.use(cors({
  origin: function (origin, cb) {
    if (!configService.ORIGINS.includes(origin) && origin != undefined) { return cb(Object.assign(new Error("origin not allowed"), { cause: 403 })) }

    cb(null, origin)
  }
}))

app.use(morgan(isProd ? "combined" : "dev"))

app.use(rateLimit({
  windowMs: 60 * 1000,
  limit: configService.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later" }
}))

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: configService.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { message: "Too many attempts, please try again later" }
})

app.use(express.json({ limit: "1mb" }))

app.use("/uploads", express.static(resolve("uploads")))

app.use("/auth", authLimiter, authController)
app.use("/user", userController)
app.use("/post", postController)

app.get("/", (req, res) => {
  res.status(200).json({
    message: "i'm running"
  })
})

app.use((req, res, next) => {
  NotFoundException("route not found")
})

app.use(errorHandler)

app.listen(port, () => {
  console.info(`server is running on port ${port}`)
})
