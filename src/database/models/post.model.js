import mongoose, { Schema } from "mongoose"
import { PrivacyEnum } from "../../common/enums/privacy.enum.js"
import { baseOptions } from "./schemaOptions.js"

const postSchema = new Schema({
  author: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  content: {
    type: String,
    trim: true,
    maxLength: 5000,
    required: function () {
      return !this.attachments?.length
    }
  },
  attachments: {
    type: [String],
    default: [],
    validate: {
      validator: (value) => value.length <= 5,
      message: "max 5 attachments"
    }
  },
  privacy: {
    type: Number,
    enum: Object.values(PrivacyEnum),
    default: PrivacyEnum.public
  },
  likesCount: { type: Number, default: 0, min: 0 },
  commentsCount: { type: Number, default: 0, min: 0 },
  editedAt: Date
}, baseOptions)

postSchema.index({ author: 1, createdAt: -1 })
postSchema.index({ privacy: 1, createdAt: -1 })

export const postModel = mongoose.model("Post", postSchema)
