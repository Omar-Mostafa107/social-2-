import mongoose, { Schema } from "mongoose"
import { baseOptions } from "./schemaOptions.js"

const likeSchema = new Schema({
  user: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  post: {
    type: Schema.Types.ObjectId,
    ref: "Post",
    required: true
  }
}, baseOptions)


likeSchema.index({ user: 1, post: 1 }, { unique: true })
likeSchema.index({ post: 1, createdAt: -1 })

export const likeModel = mongoose.model("Like", likeSchema)
