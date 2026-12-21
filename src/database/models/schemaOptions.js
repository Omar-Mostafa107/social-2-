
const clean = (doc, ret) => {
  delete ret.__v
  delete ret.id
  return ret
}

export const baseOptions = {
  timestamps: true,
  strict: true,
  strictQuery: true,
  toJSON: { virtuals: true, transform: clean },
  toObject: { virtuals: true }
}
