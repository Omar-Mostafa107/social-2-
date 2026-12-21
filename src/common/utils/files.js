import { unlink } from "node:fs/promises"
import { resolve, sep } from "node:path"

export const UPLOADS_ROOT = resolve("uploads")

// بيمسح ملفات اترفعت (المسار المتخزن زي /uploads/posts/xxx.png) من غير ما يطلع بره فولدر uploads
export const removeFiles = async (paths = []) => {
  const list = (Array.isArray(paths) ? paths : [paths]).filter((p) => typeof p === "string" && p.startsWith("/uploads/"))
  await Promise.allSettled(list.map((p) => {
    const full = resolve(UPLOADS_ROOT, p.replace(/^\/uploads\//, ""))
    if (!full.startsWith(UPLOADS_ROOT + sep)) return Promise.resolve()
    return unlink(full)
  }))
}
