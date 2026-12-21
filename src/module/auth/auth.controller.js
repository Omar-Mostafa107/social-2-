import { Router } from "express"
import * as as from "./auth.service.js"
import { response, tokenTypeEnum, validation, auth } from "../../common/index.js"
import {
  confirmEmailSchema, forgetPasswordSchema, loginSchema, loginWithGmailSchema, logoutSchema,
  resendOtpSchema, resetPasswordSchema, signupSchema, verifyForgetPasswordSchema
} from "./auth.validation.js"

export const authController = Router()


authController.post("/signup", validation(signupSchema), async (req, res, next) => {
  let user = await as.signup(req.validate.body)
  response({
    res, data: user, status: 201, message: "user created , check your email to confirm it"
  })
})

authController.post("/login", validation(loginSchema), async (req, res, next) => {
  let tokens = await as.login(req.validate.body)
  response({
    res, data: tokens, message: "user logged in"
  })
})

authController.post("/rotate-token", auth({ tokenType: tokenTypeEnum.REFRESH }), async (req, res, next) => {
  let tokens = await as.rotateToken(req.user, req.payload)
  response({
    res, data: tokens, message: "token rotated"
  })
})

authController.post("/loginWithGmail", validation(loginWithGmailSchema), async (req, res, next) => {
  let { tokens, status } = await as.loginWithGmail(req.validate.body)
  response({
    res, data: tokens, status, message: status == 200 ? "user logged in" : "user created"
  })
})


authController.post("/logout", auth({ tokenType: tokenTypeEnum.REFRESH }), validation(logoutSchema), async (req, res, next) => {
  await as.logout(req.payload, req.validate.body ?? {})
  response({
    res,
    message: "logged out"
  })
})

authController.post("/confirm-email", validation(confirmEmailSchema), async (req, res, next) => {
  await as.confirmEmail(req.validate.body)

  response({
    res,
    message: "Your email confirmed"
  })
})


authController.post("/resend-otp", validation(resendOtpSchema), async (req, res, next) => {
  await as.resendOtp(req.validate.body)

  response({
    res,
    message: "New email send"
  })
})

authController.post("/forget-password", validation(forgetPasswordSchema), async (req, res, next) => {
  await as.forgetPassword(req.validate.body)

  response({
    res,
    message: "New email send"
  })
})

authController.post("/verify-forget-password-otp", validation(verifyForgetPasswordSchema), async (req, res, next) => {
  let data = await as.verifyForgetPassword(req.validate.body)

  response({
    res,
    message: "done",
    data
  })
})


authController.post("/reset-password", validation(resetPasswordSchema), async (req, res, next) => {
  await as.resetPassword(req.validate.body)

  response({
    res,
    message: "password changed , please login again"
  })
})
