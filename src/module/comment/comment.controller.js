import { Router } from "express"
import * as cs from "./comment.service.js"
import { auth, optionalAuth, response, validation } from "../../common/index.js"
import { createCommentSchema, deleteCommentSchema, getCommentsSchema, updateCommentSchema } from "./comment.validation.js"


export const commentController = Router({
  caseSensitive: true,
  strict: true,
  mergeParams: true
})

commentController.post("/", auth(), validation(createCommentSchema), async (req, res, next) => {
  let data = await cs.createComment(req.user, req.validate.params, req.validate.body)
  response({
    res, status: 201, message: "Comment created", data
  })
})

commentController.get("/", optionalAuth(), validation(getCommentsSchema), async (req, res, next) => {
  let data = await cs.getComments(req.user, req.validate.params, req.validate.query)
  response({
    res, message: "Comments fetched", data
  })
})

commentController.patch("/:commentId", auth(), validation(updateCommentSchema), async (req, res, next) => {
  let data = await cs.updateComment(req.user, req.validate.params, req.validate.body)
  response({
    res, message: "Comment updated", data
  })
})

commentController.delete("/:commentId", auth(), validation(deleteCommentSchema), async (req, res, next) => {
  let data = await cs.deleteComment(req.user, req.validate.params)
  response({
    res, message: "Comment deleted", data
  })
})
