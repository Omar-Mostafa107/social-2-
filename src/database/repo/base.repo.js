export default (model) => {
  return {
    findOne: async ({ filter, projection, options, populate }) => {
      let data = await model.findOne(filter, projection, options).populate(populate || undefined)
      return data
    },

    findById: async ({ id, projection, options, populate }) => {
      let data = await model.findById(id, projection, options).populate(populate || undefined)
      return data
    },

    find: async ({ filter, projection, options, populate, sort, limit }) => {
      let query = model.find(filter, projection, options)
      if (sort) query.sort(sort)
      if (limit) query.limit(limit)
      if (populate) query.populate(populate)
      return await query.exec()
    },

    exists: async ({ filter }) => {
      return await model.exists(filter)
    },

    countDocuments: async ({ filter }) => {
      return await model.countDocuments(filter)
    },


    findOneAndUpdate: async ({ filter, update, options, populate }) => {
      let data = await model.findOneAndUpdate(filter, update, { returnDocument: "after", ...options }).populate(populate || undefined)
      return data
    },

    findByIdAndUpdate: async ({ id, update, options, populate }) => {
      let data = await model.findByIdAndUpdate(id, update, { returnDocument: "after", ...options }).populate(populate || undefined)
      return data
    },


    pagination: async ({ filter, projection, page, limit, sort = undefined, populate, lean = false }) => {
      page = Math.max(Number(page) || 1, 1)
      limit = Math.min(Math.max(Number(limit) || 10, 1), 50)
      let skip = (page - 1) * limit

      let query = model.find(filter, projection).skip(skip).limit(limit)

      if (sort) {
        query.sort(sort)
      }

      if (populate) {
        query.populate(populate)
      }

      if (lean) {
        query.lean()
      }
      let [result, totalDocs] = await Promise.all([
        query.exec(),
        model.countDocuments(filter)
      ])
      let currPage = page
      let totalPages = Math.ceil(totalDocs / limit)
      let hasNextPage = page < totalPages
      let hasPrevPage = page > 1
      return {result , meta :{
        total : totalDocs,
        currPage,
        totalPages,
        hasNextPage ,
        hasPrevPage
      }}
    },



    findOneAndDelete: async ({ filter }) => {
      let data = await model.findOneAndDelete(filter)
      return data
    },

    findByIdAndDelete: async ({ id }) => {
      let data = await model.findByIdAndDelete(id)
      return data
    },


    create: async ({ data, options }) => {
      return await model.create(data, options)
    },

    updateOne: async ({ filter, update, options }) => {
      return await model.updateOne(filter, update, options)
    },

    updateMany: async ({ filter, update, options }) => {
      return await model.updateMany(filter, update, options)
    },

    deleteOne: async ({ filter }) => {
      return await model.deleteOne(filter)
    },

    deleteMany: async ({ filter }) => {
      return await model.deleteMany(filter)
    },



  }
}
