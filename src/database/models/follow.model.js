import mongoose, { Schema } from "mongoose"
import { baseOptions } from "./schemaOptions.js"


const followSchema = new Schema({
  follower: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  following: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true
  }
}, baseOptions)

followSchema.index({ follower: 1, following: 1 }, { unique: true })
followSchema.index({ following: 1, createdAt: -1 })
followSchema.index({ follower: 1, createdAt: -1 })

export const followModel = mongoose.model("Follow", followSchema)
