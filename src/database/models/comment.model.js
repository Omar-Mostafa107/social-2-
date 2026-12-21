import mongoose, { Schema } from "mongoose"
import { baseOptions } from "./schemaOptions.js"

const commentSchema = new Schema({
  post: {
    type: Schema.Types.ObjectId,
    ref: "Post",
    required: true
  },
  author: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  
  parent: {
    type: Schema.Types.ObjectId,
    ref: "Comment",
    default: null
  },
  content: {
    type: String,
    trim: true,
    minLength: 1,
    maxLength: 2000,
    required: true
  },
  repliesCount: { type: Number, default: 0, min: 0 },
  editedAt: Date
}, baseOptions)

commentSchema.index({ post: 1, parent: 1, createdAt: -1 })

export const commentModel = mongoose.model("Comment", commentSchema)
