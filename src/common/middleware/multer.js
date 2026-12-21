import multer from "multer"
import crypto from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { fileTypeFromBuffer } from "file-type"
import { BadRequestException } from "../utils/exceptions.js"
import { UPLOADS_ROOT } from "../utils/files.js"

export let fileTypes = {
  image: ["image/jpeg", "image/png", "image/webp"],
  pdf: ["application/pdf"]
}


export const multerMiddleWare = ({ types = fileTypes.image, maxFileSize = 5 } = {}) => {
  let fileFilter = function (req, file, cb) {
    if (!types.includes(file.mimetype)) {
      return cb(Object.assign(new Error("not allowed file type"), { cause: 400 }), false)
    }
    cb(null, true)
  }
  return multer({
    storage: multer.memoryStorage(), fileFilter, limits: {
      fileSize: maxFileSize * 1024 * 1024
    }
  })
}

export const processFiles = ({ types = fileTypes.image, storageFolder = "general" }) => {
  return async (req, res, next) => {
    if (req.file) {
      let [detected] = await detectTypes([req.file], types)
      req.file = await saveFile({ file: req.file, storageFolder, detected })
    } else if (Array.isArray(req.files) && req.files.length > 0) {
    
      let detected = await detectTypes(req.files, types)
      req.files = await Promise.all(req.files.map((file, i) => saveFile({ file, storageFolder, detected: detected[i] })))
    }
    next()
  }
}

const detectTypes = async (files, types) => {
  let results = await Promise.all(files.map((file) => fileTypeFromBuffer(file.buffer)))
  results.forEach((result) => {
    if (!result || !types.includes(result.mime)) {
      BadRequestException("not allowed file type")
    }
  })
  return results
}

const saveFile = async ({ file, storageFolder, detected }) => {
  let filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${detected.ext}`
  let dir = join(UPLOADS_ROOT, storageFolder)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, filename), file.buffer)

  file.mimetype = detected.mime
  file.filename = filename
  file.destination = dir
  file.path = `/uploads/${storageFolder}/${filename}`
  delete file.buffer
  return file
}
