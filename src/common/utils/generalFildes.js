import { z } from "zod"
import getErrorMessage from "./getErrorMessage.js"
import { Types } from "mongoose"

export default {
  email: (lang) => z.string({ error: getErrorMessage("invalidEmail", lang) }).trim().toLowerCase()
    .pipe(z.email({ error: getErrorMessage("invalidEmail", lang) })),
  password: (lang) => z.string().min(8, { error: getErrorMessage("shortPassword", lang) }).max(64),
  username: (lang) => z.string().trim().toLowerCase()
    .min(3).max(30)
    .regex(/^[a-z0-9_.]+$/, { error: getErrorMessage("invalidUsername", lang) }),
  phone: (lang) => z.e164({ pattern: /^01[0-25]\d{8}$/ }),
  otp: (lang) => z.string().regex(/^\d{6}$/, { error: "otp must be 6 digits" }),
  id: (lang) => z.string().length(24).refine((data) => Types.ObjectId.isValid(data), { error: "invalid id" }),
  file: (lang) => z.strictObject({
    fieldname: z.string(),
    originalname: z.string(),
    encoding: z.string(),
    mimetype: z.string(),
    size: z.number(),
    path: z.string(),
    destination: z.string().optional(),
    filename: z.string().optional(),
    buffer: z.instanceof(Buffer).optional()
  }),

  limit: (lang) => z.coerce.number().int().min(1).max(50).default(10),
  page: (lang) => z.coerce.number().int().min(1).default(1)
}
