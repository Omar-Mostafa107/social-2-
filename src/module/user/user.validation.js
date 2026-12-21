import {z} from "zod"
import { gf } from "../../common/index.js"

export const userIdSchema = (lang)=>z.object({
  params : z.strictObject({
    userId : gf.id(lang)
  })
})

export const updateUserSchema = (lang)=>z.object({
  body : z.strictObject({
    fullName : z.string().trim().min(2).max(100).optional(),
    username : gf.username(lang).optional(),
    bio : z.string().trim().max(160).optional(),
    phone : gf.phone(lang).optional(),
    gender : z.enum([0, 1]).optional()
  }).refine((body)=>Object.keys(body).length > 0 , {error : "nothing to update"})
})

export const imageSchema = (lang)=>z.object({
  file : gf.file(lang)
})

export const searchUsersSchema = (lang)=>z.object({
  query : z.strictObject({
    q : z.string().trim().min(1).max(50),
    limit : gf.limit(lang),
    page : gf.page(lang)
  })
})

export const followListSchema = (lang)=>z.object({
  params : z.strictObject({
    userId : gf.id(lang)
  }),
  query : z.strictObject({
    limit : gf.limit(lang),
    page : gf.page(lang)
  })
})
