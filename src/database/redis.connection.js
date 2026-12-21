import { createClient } from "redis"
import configService from "../config/config.service.js";

export const client = createClient({
  url: configService.REDIS_URI,
});

client.on("error", function(err) {
  console.error("redis error:", err.message)
});

