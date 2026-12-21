import { z } from "zod"
import { gf } from "../../common/index.js"

export const createCommentSchema = (lang) => z.object({
  params: z.strictObject({
    postId: gf.id(lang)
  }),
  body: z.strictObject({
    content: z.string().trim().min(1).max(2000),
    parentId: gf.id(lang).optional()
  })
})

export const getCommentsSchema = (lang) => z.object({
  params: z.strictObject({
    postId: gf.id(lang)
  }),
  query: z.strictObject({
    parentId: gf.id(lang).optional(),
    limit: gf.limit(lang),
    page: gf.page(lang)
  })
})

export const updateCommentSchema = (lang) => z.object({
  params: z.strictObject({
    postId: gf.id(lang),
    commentId: gf.id(lang)
  }),
  body: z.strictObject({
    content: z.string().trim().min(1).max(2000)
  })
})

export const deleteCommentSchema = (lang) => z.object({
  params: z.strictObject({
    postId: gf.id(lang),
    commentId: gf.id(lang)
  })
})
