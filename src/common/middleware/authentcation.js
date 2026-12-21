import ur from "../../database/repo/user.repo.js"
import { authEnum, BadRequestException, myCompare, NotFoundException, tokenTypeEnum, UnauthorizedException } from "../index.js"
import { verifyToken } from "../security/jwt.js"


export const auth = ({ tokenType = tokenTypeEnum.ACCESS } = {}) => {
  return async (req, res, next) => {
    if(!req?.headers?.authorization) UnauthorizedException("not allowed")
    let [prefix, token] = req.headers.authorization.split(" ")
    if (!token) {
      BadRequestException("token not provided")
    }

    let {user,payload} =  await authLogic(prefix, token , tokenType )
    req.user = user
    req.payload = payload
    next()
  }
}


export const optionalAuth = ({ tokenType = tokenTypeEnum.ACCESS } = {}) => {
  return async (req, res, next) => {
    if (!req?.headers?.authorization) return next()
    return auth({ tokenType })(req, res, next)
  }
}


export const authLogic = async(prefix ,token ,tokenType )=>{

    switch (prefix) {
      case authEnum.basic: {
        let data = Buffer.from(token, "base64").toString()
        let [email, password] = data.split(":")
        let user = await ur.findOne({filter:{ email }})

        if (!user || !user.password) NotFoundException("user not found")

        let correctPassword = await myCompare({ plainText : password , encrypted : user.password })

        if (!correctPassword) NotFoundException("user not found")
        return {user}
      }

      case authEnum.Bearer: {
        let payload = await verifyToken({
          token,
          tokenType
        })
        let userExists = await ur.findById({id:payload.sub , projection:{password:0}})
        if(!userExists) NotFoundException("user not exists")
        return {user:userExists , payload}
      }

      default:
        BadRequestException("Invalid auth method")
        break;

    }
}
