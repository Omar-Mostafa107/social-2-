import jwt from "jsonwebtoken"
import configService from "../../config/config.service.js"
import { tokenTypeEnum } from "../enums/tokenType.enum.js"
import { RoleEnum } from "../enums/role.enum.js"
import crypto from "node:crypto"
import { get } from "../service/cache.service.js"
import { UnauthorizedException } from "../utils/exceptions.js"
import { userRevokeKey } from "../service/cacheKeys.service.js"
import ur from "./../../database/repo/user.repo.js"

export const createTokens = ({ payload = {}, options = {}, role = RoleEnum.user }) => {
  let secrets = getRoleSecret(role)
  let jwtid = crypto.randomBytes(10).toString("hex")
  
  let accessToken = createToken({
    role,
    payload,
    options: {
      ...options, expiresIn: configService.JWT_ACCESS_EXP , jwtid
    }, 
    secret: secrets.access
  })

  let refreshToken = createToken({
    role,
    payload,
    options: {
      ...options, expiresIn: configService.JWT_REFRESH_EXP , jwtid
    },
    secret: secrets.refresh
  })

  return { accessToken, refreshToken }
}

const getSecret = ({tokenType = tokenTypeEnum.ACCESS ,role = RoleEnum.user}) => {
  let secrets = getRoleSecret(role)
  return tokenType == tokenTypeEnum.REFRESH ? secrets.refresh : secrets.access
}

const getRoleSecret = role =>{
  let secrets
  switch(role){
    case RoleEnum.admin :
      secrets = {
        access : configService.JWT_ACCESS_ADMIN_SECRET,
        refresh : configService.JWT_REFRESH_ADMIN_SECRET
      }
      break
    
      default :
      secrets = {
        access : configService.JWT_ACCESS_USER_SECRET,
        refresh : configService.JWT_REFRESH_USER_SECRET
      }
      break
  }
  return secrets
} 

export const createToken = ({ payload = {}, options = {}, secret = configService.JWT_SECRET }) => {
  return jwt.sign(payload, secret, options)
}

export const verifyToken = async ({ token, tokenType = tokenTypeEnum.ACCESS  }) => {
  const decoded = jwt.decode(token)
  if(!decoded || !decoded.sub || !Array.isArray(decoded.aud)) UnauthorizedException("invalid token")
  let {aud ,sub, jti , iat} = decoded
  
  let isRevoked = await get({key : userRevokeKey({userId:sub , jti})})
  if(isRevoked) UnauthorizedException("This token is revoked")

  let user = await ur.findById({id:sub , projection:{changeCredenitalsAt:1}})

  if(!user) UnauthorizedException("user not exists")

  let changeCredenitalsAt = Math.ceil(user.changeCredenitalsAt?.getTime()/1000) || 0

  if(changeCredenitalsAt > iat){
    UnauthorizedException("This token is revoked")
  }

  try{
    return jwt.verify(token, getSecret({tokenType ,role : aud[0]}))
  }catch(e){
    UnauthorizedException(e.message)
  }
}