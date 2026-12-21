import { BadRequestException, ConflictException, NotFoundException } from "../../common/utils/exceptions.js"
import { decryption, encryption } from "../../common/security/encryption.js"
import { removeFiles } from "../../common/utils/files.js"
import { followRepo, userRepo } from "../../database/repo/index.js"

const confirmedUser = { confirmEmail: { $exists: true, $ne: null } }

const publicProjection = {
  firstName: 1, lastName: 1, username: 1, bio: 1, image: 1, coverImage: 1,
  followersCount: 1, followingCount: 1, postsCount: 1, createdAt: 1
}

const findConfirmedUser = async (userId, projection = { _id: 1 }) => {
  let user = await userRepo.findOne({ filter: { _id: userId, ...confirmedUser }, projection })
  if (!user) NotFoundException("user not found")
  return user
}

export const getMyProfile = async (user) => {
  let data = user.toJSON()
  if (user.phone) data.phone = decryption(user.phone)
  return data
}

export const getUserProfile = async (userId, viewer) => {
  let user = await findConfirmedUser(userId, publicProjection)
  let data = user.toJSON()

  if (!viewer) return data

  let isMe = viewer._id.equals(user._id)
  data.isMe = isMe
  if (!isMe) {
    let [isFollowing, isFollowedBy] = await Promise.all([
      followRepo.exists({ filter: { follower: viewer._id, following: user._id } }),
      followRepo.exists({ filter: { follower: user._id, following: viewer._id } })
    ])
    data.isFollowing = !!isFollowing
    data.isFollowedBy = !!isFollowedBy
  }
  return data
}

export const updateUser = async (user, data) => {
  let update = { ...data }

  if (update.fullName) {
    let [firstName, ...rest] = update.fullName.split(/\s+/)
    update.firstName = firstName
    update.lastName = rest.join(" ")
    delete update.fullName
  }
  if (update.phone) update.phone = encryption(update.phone)

  let updated = await userRepo.findByIdAndUpdate({
    id: user._id,
    update,
    options: { runValidators: true }
  })
  return await getMyProfile(updated)
}

// field = image | coverImage
export const updateImage = async (user, field, file) => {
  if (!file) BadRequestException("image is required")
  let old = user[field]
  let updated = await userRepo.findByIdAndUpdate({
    id: user._id,
    update: { [field]: file.path }
  })
  // لو الصورة القديمة كانت ملف عندنا نمسحه (صورة Google بتبقى لينك فمش هتتمسح)
  await removeFiles([old])
  return await getMyProfile(updated)
}

export const searchUsers = async ({ q, page, limit }) => {
  let regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
  let users = await userRepo.pagination({
    filter: {
      ...confirmedUser,
      $or: [{ username: regex }, { firstName: regex }, { lastName: regex }]
    },
    projection: publicProjection,
    page,
    limit,
    sort: { followersCount: -1, createdAt: -1 }
  })
  return users
}

export const follow = async (user, { userId }) => {
  if (user._id.equals(userId)) BadRequestException("you cant follow yourself")
  await findConfirmedUser(userId)

  try {
    await followRepo.create({ data: { follower: user._id, following: userId } })
  } catch (e) {
    if (e.code == 11000) ConflictException("you already follow this user")
    throw e
  }

  await Promise.all([
    userRepo.updateOne({ filter: { _id: user._id }, update: { $inc: { followingCount: 1 } } }),
    userRepo.updateOne({ filter: { _id: userId }, update: { $inc: { followersCount: 1 } } })
  ])
  return { following: true }
}

export const unfollow = async (user, { userId }) => {
  let removed = await followRepo.deleteOne({ filter: { follower: user._id, following: userId } })
  if (removed.deletedCount == 0) NotFoundException("you dont follow this user")

  await Promise.all([
    userRepo.updateOne({ filter: { _id: user._id }, update: { $inc: { followingCount: -1 } } }),
    userRepo.updateOne({ filter: { _id: userId }, update: { $inc: { followersCount: -1 } } })
  ])
  return { following: false }
}

const userCard = { path: "", select: "firstName lastName username image" }

export const getFollowers = async ({ userId }, { page, limit }) => {
  await findConfirmedUser(userId)
  let { result, meta } = await followRepo.pagination({
    filter: { following: userId },
    page,
    limit,
    sort: { createdAt: -1 },
    populate: { ...userCard, path: "follower" }
  })
  return { result: result.map((f) => f.follower), meta }
}

export const getFollowing = async ({ userId }, { page, limit }) => {
  await findConfirmedUser(userId)
  let { result, meta } = await followRepo.pagination({
    filter: { follower: userId },
    page,
    limit,
    sort: { createdAt: -1 },
    populate: { ...userCard, path: "following" }
  })
  return { result: result.map((f) => f.following), meta }
}
