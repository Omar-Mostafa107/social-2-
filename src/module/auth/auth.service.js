import crypto from "node:crypto"
import { OAuth2Client } from 'google-auth-library';
import { emailEventsEnum, HashEnum, logoutEnum, myCompare, myHash, ProviderEnum } from "../../common/index.js"
import { encryption } from "../../common/security/encryption.js"
import { createTokens } from "../../common/security/jwt.js"
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException, TooManyRequests, UnauthorizedException } from "../../common/index.js"
import configService from "../../config/config.service.js"
import ur from "./../../database/repo/user.repo.js"
import { del, delByPrefix, expire, get, incrBy, set, ttl } from "../../common/service/cache.service.js";
import { userBlockKey, userKeyBase, userOtpTrailsKey, userRevokeKey, userSubjectedOtpKey, userWrongOtpTrailsKey } from "../../common/service/cacheKeys.service.js";
import { emailEvents } from "../../common/events/email.events.js";


const client = new OAuth2Client();

const issueTokens = (user) => {
  return createTokens({
    options: { subject: user._id.toString(), issuer: configService.JWT_ISSUER, audience: [user.role] },
    role: user.role
  })
}

// handle فريد لمستخدمين Google (من أول الإيميل + رقم عشوائي)
const generateUsername = async (email) => {
  const base = email.split("@")[0].toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 20) || "user"
  for (let i = 0; i < 5; i++) {
    const candidate = `${base}${crypto.randomInt(1000, 10000)}`
    const taken = await ur.findOne({ filter: { username: candidate }, projection: { _id: 1 } })
    if (!taken) return candidate
  }
  return `${base}${crypto.randomBytes(4).toString("hex")}`
}

export const signup = async ({ email, username, fullName, password, phone, gender }) => {
  let found = await ur.findOne({
    filter: { $or: [{ email }, { username }] },
    projection: { email: 1, username: 1 }
  })

  if (found) ConflictException(found.email == email ? "user already exists" : "username already taken")

  let user = await ur.create({
    data: {
      email,
      username,
      fullName,
      gender,
      password: await myHash({ plainText: password, lib: HashEnum.argon }),
      ...(phone ? { phone: encryption(phone) } : {})
    }
  })
  await createAndSendOtp({ user, subject: emailEventsEnum.SIGNUP })

  return user.toJSON()
}

const createAndSendOtp = async ({ user, subject, maxTrails = 5, blockedTtl = 900 }) => {
  let userId = user._id.toString()

  let blockTtl = await ttl({ key: userBlockKey({ userId, subject }) })
  if (blockTtl > 0) {
    UnauthorizedException(`You cant request new OTP , please try again after ${Math.ceil(blockTtl / 60)} minutes`)
  }

  let trailsKey = userOtpTrailsKey({ userId, subject })
  let userTrails = Number(await get({ key: trailsKey })) || 0
  if (userTrails >= maxTrails) {
    await set({
      key: userBlockKey({ userId, subject }),
      value: 1,
      ttl: blockedTtl
    })
    await del({ keys: [trailsKey] })
    TooManyRequests(`Too many requests , try again after ${Math.ceil(blockedTtl / 60)} minutes`)
  }

  let otp = crypto.randomInt(100000, 1000000).toString()
  await set({
    key: userSubjectedOtpKey({ userId, subject }),
    value: otp,
    ttl: 300
  })

  emailEvents.emit(subject, {
    receivers: { to: user.email },
    otp
  })
  let count = await incrBy({ key: trailsKey })
  if (count == 1) await expire({ key: trailsKey, ttl: 3600 })
}

export const login = async ({ email, password }) => {
  let user = await ur.findOne({ filter: { email }, options: { lean: true } })

  if (!user) NotFoundException("user not found")
  if (user.provider != ProviderEnum.system) ForbiddenException("this account uses google login")
  if (!user.confirmEmail) {
    await createAndSendOtp({user , subject:emailEventsEnum.SIGNUP})
    ForbiddenException("user not confirmed , check your email")
  }
  let matchPassword = await myCompare({ plainText: password, encrypted: user.password, lib: HashEnum.argon })
  if (!matchPassword) NotFoundException("user not found")

  return issueTokens(user)
}

export const rotateToken = async (user, payload) => {
  let accessExpAt = payload.iat * 1000 + configService.JWT_ACCESS_EXP * 1000

  if (Date.now() < accessExpAt) {
    ConflictException("access token still valid")
  }

  let tokens = issueTokens(user)

  await revokeTokens(payload)

  return tokens
}


export const loginWithGmail = async (data) => {
  const ticket = await client.verifyIdToken({
    idToken: data.idToken,
    audience: configService.GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();
  let { email, email_verified, picture, name } = payload
  if (!email_verified) UnauthorizedException("this email is not verified")
  email = email.toLowerCase()
  let status = 200
  let user = await ur.findOne({ filter: { email } })

  if (!user) {
    user = await ur.create({
      data: {
        email,
        image: picture,
        fullName: name || email.split("@")[0],
        username: await generateUsername(email),
        provider: ProviderEnum.google,
        confirmEmail: new Date()
      }
    })
    status = 201
  }

  return {
    tokens: issueTokens(user), status
  }
}

export const logout = async (payload, { action = logoutEnum.DEVICE } = {}) => {
  switch (action) {
    case logoutEnum.DEVICE:
      return await revokeTokens(payload)

    default:
      await ur.updateOne({ filter: { _id: payload.sub }, update: { changeCredenitalsAt: Date.now() } })
      await delByPrefix({ prefix: userKeyBase({ userId: payload.sub }) })
      return

  }
}

const revokeTokens = async (payload) => {
  let { exp, jti, sub } = payload
  let nowInSec = Math.ceil(Date.now() / 1000)
  let ttl = exp - nowInSec
  if (ttl > 0) {
    await set({
      key: userRevokeKey({ userId: sub, jti }),
      value: jti,
      ttl
    })
  }
  return { ...payload, nowInSec, ttl }
}


export const confirmEmail = async ({ email, otp }) => {
  let user = await ur.findOne({ filter: { email } })

  if (!user) {
    NotFoundException("user not found")
  }
  if (user.confirmEmail) {
    ConflictException("email already confirmed")
  }

  let userId = user._id.toString()
  let subject = emailEventsEnum.SIGNUP

  await verifyOTP({ userId, subject, otp })

  user.confirmEmail = new Date()
  await user.save()
  await delByPrefix({ prefix: userSubjectedOtpKey({ userId, subject }) })
}

export const resendOtp = async ({ email }) => {
  let subject = emailEventsEnum.SIGNUP
  let user = await ur.findOne({
    filter: {
      $and: [
        { email },
        {
          $or: [
            { confirmEmail: { $exists: false } },
            { confirmEmail: { $eq: null } }
          ]
        }
      ]
    }
  })

  if (!user) NotFoundException("user not found or already confirmed")

  let otpExists = await ttl({ key: userSubjectedOtpKey({ userId: user._id.toString(), subject }) })
  if (otpExists > 0) ConflictException("Old otp still valid")

  await createAndSendOtp({ user, subject })
}

export const forgetPassword = async ({ email }) => {
  let user = await ur.findOne({ filter: { email, provider: ProviderEnum.system, confirmEmail: { $exists: true, $ne: null } } })
  if (!user) {
    NotFoundException("user not found or not confirmed")
  }

  await createAndSendOtp({
    user, subject: emailEventsEnum.FORGET
  })
}

const checkForgetPasswordOtp = async ({ email, otp }) => {
  let user = await ur.findOne({ filter: { email } })
  if (!user) {
    NotFoundException("user not found")
  }
  let userId = user._id.toString()
  let subject = emailEventsEnum.FORGET
  await verifyOTP({
    userId, subject, otp
  })

  // الـ otp بيفضل صالح لحد ما نعمل reset (5 دقايق)
  await set({
    key: userSubjectedOtpKey({ userId, subject }),
    value: otp,
    ttl: 300
  })

  return user
}

export const verifyForgetPassword = async ({ email, otp }) => {
  await checkForgetPasswordOtp({ email, otp })
  return { verified: true }
}

export const resetPassword = async ({ email, otp, newPassword }) => {
  let user = await checkForgetPasswordOtp({ email, otp })
  user.password = await myHash({ plainText: newPassword })
  // أي توكن اتعمل قبل كده يبقى باطل
  user.changeCredenitalsAt = new Date()
  await user.save()
  await delByPrefix({ prefix: userSubjectedOtpKey({ userId: user._id.toString(), subject: emailEventsEnum.FORGET }) })
}

const verifyOTP = async ({ userId, subject, otp }) => {
  let blockedUntil = await ttl({ key: userBlockKey({ userId, subject }) })
  if (blockedUntil > 0) {
    UnauthorizedException(`please try again after ${Math.ceil(blockedUntil / 60)} minutes`)
  }

  let wrongKey = userWrongOtpTrailsKey({ userId, subject })
  let wrongOtpTrails = Number(await get({ key: wrongKey })) || 0

  if (wrongOtpTrails >= 5) {
    await set({
      key: userBlockKey({ userId, subject }),
      value: 1,
      ttl: 900
    })
    await del({ keys: [wrongKey] })
    TooManyRequests("Too many requests try again after 15 minutes")
  }

  let stored = await get({
    key: userSubjectedOtpKey({ userId, subject }),
  })

  if (stored === null || String(stored) !== String(otp)) {
    let count = await incrBy({ key: wrongKey })
    if (count == 1) await expire({ key: wrongKey, ttl: 900 })
    BadRequestException(stored === null ? "otp expired or not requested" : "wrong otp")
  }
}
