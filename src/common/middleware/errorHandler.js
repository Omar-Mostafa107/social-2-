import { ZodError } from "zod"
import { removeFiles } from "../utils/files.js"


const cleanupUploadedFiles = async (req) => {
  const files = [
    ...(req.file ? [req.file] : []),
    ...(Array.isArray(req.files) ? req.files : [])
  ]
  if (files.length > 0) {
    await removeFiles(files.map((f) => f.path))
  }
}

export const errorHandler = async (err, req, res, next) => {
  let status = typeof err.cause == "number" ? err.cause : 500
  let message = err.message || "internal server error"

  if (err instanceof ZodError) {
    status = 400
    message = JSON.parse(err.message)
  } else if (err.name == "MulterError") {
    status = 400
  } else if (err.code == 11000) {
    // duplicate key من MongoDB
    status = 409
    message = `${Object.keys(err.keyPattern || {})[0] || "value"} already exists`
  } else if (err.type == "entity.parse.failed") {
    status = 400
    message = "invalid json body"
  }

  await cleanupUploadedFiles(req).catch(() => { })

  if (status >= 500) console.error(err)

  res.status(status).json({
    message,
    ...( process.env.NODE_ENV == "production" ? {} : {stack : err.stack} )
  })
}
