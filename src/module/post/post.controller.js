import { Router } from "express"
import * as ps from "./post.service.js"
import { auth, fileTypes, multerMiddleWare, optionalAuth, processFiles, response, validation } from "../../common/index.js"
import { commentController } from "../comment/comment.controller.js"
import {
  createPostSchema, listPostsSchema, postIdSchema, postListByIdSchema, updatePostSchema, userPostsSchema
} from "./post.validation.js"

export const postController = Router()

// /post/:postId/comment
postController.use("/:postId/comment", commentController)

postController.post("/",
  auth(),
  multerMiddleWare({ types: fileTypes.image }).array("attachments", 5),
  processFiles({ storageFolder: "posts", types: fileTypes.image }),
  validation(createPostSchema),
  async (req, res, next) => {
    let data = await ps.createPost(req.user, req.validate.body, req.validate.files)
    response({
      res, status: 201, message: "Post created", data
    })
  })


postController.get("/feed", auth(), validation(listPostsSchema), async (req, res, next) => {
  let data = await ps.getFeed(req.user, req.validate.query)
  response({
    res, message: "Feed fetched", data
  })
})

postController.get("/explore", optionalAuth(), validation(listPostsSchema), async (req, res, next) => {
  let data = await ps.getExplore(req.user, req.validate.query)
  response({
    res, message: "Posts fetched", data
  })
})

postController.get("/:postId", optionalAuth(), validation(postIdSchema), async (req, res, next) => {
  let data = await ps.getPost(req.user, req.validate.params)
  response({
    res, message: "Post fetched", data
  })
})

postController.patch("/:postId", auth(), validation(updatePostSchema), async (req, res, next) => {
  let data = await ps.updatePost(req.user, req.validate.params, req.validate.body)
  response({
    res, message: "Post updated", data
  })
})

postController.delete("/:postId", auth(), validation(postIdSchema), async (req, res, next) => {
  let data = await ps.deletePost(req.user, req.validate.params)
  response({
    res, message: "Post deleted", data
  })
})

postController.post("/:postId/like", auth(), validation(postIdSchema), async (req, res, next) => {
  let data = await ps.toggleLike(req.user, req.validate.params)
  response({
    res, message: data.liked ? "Post liked" : "Post unliked", data
  })
})

postController.get("/:postId/likes", optionalAuth(), validation(postListByIdSchema), async (req, res, next) => {
  let data = await ps.getPostLikes(req.user, req.validate.params, req.validate.query)
  response({
    res, message: "Likes fetched", data
  })
})


export const userPostsController = Router({
  caseSensitive: true,
  strict: true,
  mergeParams: true
})

userPostsController.get("/", optionalAuth(), validation(userPostsSchema), async (req, res, next) => {
  let data = await ps.getUserPosts(req.user, req.validate.params, req.validate.query)
  response({
    res, message: "Posts fetched", data
  })
})
