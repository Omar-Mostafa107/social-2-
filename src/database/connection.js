import mongoose from "mongoose";
import configService from "../config/config.service.js";
import { client } from "./redis.connection.js";

export const dbConnect = async()=>{
  try{
    await mongoose.connect(configService.DB_URI)
    await mongoose.syncIndexes()
    console.info("DB connected")
    await client.connect()
    console.info("redis connected")
  }catch(e){
    console.log(e.message)
    process.exit(1)
  }
}