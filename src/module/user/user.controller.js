import {Router} from "express"
import * as us from "./user.service.js"
import { response, RoleEnum, tokenTypeEnum } from "../../common/index.js"
import { auth, authorization, optionalAuth, validation } from "../../common/middleware/index.js"
import { followListSchema, imageSchema, searchUsersSchema, updateUserSchema, userIdSchema } from "./user.validation.js"
import { fileTypes, multerMiddleWare, processFiles } from "../../common/middleware/multer.js"
import { userPostsController } from "../post/post.controller.js"

export const userController = Router()

// /user/:userId/posts
userController.use("/:userId/posts" , userPostsController)

// ---- مسارات ثابتة لازم تتكتب قبل /:userId ----
userController.get("/profile" , auth({tokenType : tokenTypeEnum.ACCESS}) ,async (req,res,next)=>{
  let data = await us.getMyProfile(req.user)
  response({
    res , data , message : "user fetched"
  })
})

userController.get("/admin-profile" , auth({tokenType : tokenTypeEnum.ACCESS}) , authorization([RoleEnum.admin]) ,async (req,res,next)=>{
  let data = await us.getMyProfile(req.user)
  response({
    res , data , message : "user fetched"
  })
})

userController.patch("/profile" , auth() , validation(updateUserSchema) , async (req,res,next)=>{
  let data = await us.updateUser(req.user , req.validate.body)
  response({
    res , data , message : "user updated"
  })
})

userController.patch("/profile-image" ,
  auth() ,
  multerMiddleWare({types : fileTypes.image}).single("image"),
  processFiles({storageFolder : "users" , types : fileTypes.image}),
  validation(imageSchema),
  async (req,res,next)=>{
    let data = await us.updateImage(req.user , "image" , req.validate.file)
    response({
      res , data , message : "profile image updated"
    })
})

userController.patch("/cover-image" ,
  auth() ,
  multerMiddleWare({types : fileTypes.image}).single("image"),
  processFiles({storageFolder : "users" , types : fileTypes.image}),
  validation(imageSchema),
  async (req,res,next)=>{
    let data = await us.updateImage(req.user , "coverImage" , req.validate.file)
    response({
      res , data , message : "cover image updated"
    })
})

userController.get("/search" , validation(searchUsersSchema) , async (req,res,next)=>{
  let data = await us.searchUsers(req.validate.query)
  response({
    res , data , message : "users fetched"
  })
})

// ---- مسارات بـ :userId ----
userController.get("/:userId" , optionalAuth() , validation(userIdSchema) , async (req,res,next)=>{
  let data = await us.getUserProfile(req.validate.params.userId , req.user)
  response({
    res , data , message : "user fetched"
  })
})

userController.post("/:userId/follow" , auth() , validation(userIdSchema) , async (req,res,next)=>{
  let data = await us.follow(req.user , req.validate.params)
  response({
    res , data , message : "followed"
  })
})

userController.delete("/:userId/follow" , auth() , validation(userIdSchema) , async (req,res,next)=>{
  let data = await us.unfollow(req.user , req.validate.params)
  response({
    res , data , message : "unfollowed"
  })
})

userController.get("/:userId/followers" , validation(followListSchema) , async (req,res,next)=>{
  let data = await us.getFollowers(req.validate.params , req.validate.query)
  response({
    res , data , message : "followers fetched"
  })
})

userController.get("/:userId/following" , validation(followListSchema) , async (req,res,next)=>{
  let data = await us.getFollowing(req.validate.params , req.validate.query)
  response({
    res , data , message : "following fetched"
  })
})
