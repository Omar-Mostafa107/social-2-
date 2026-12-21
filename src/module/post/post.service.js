import { NotFoundException, BadRequestException } from "../../common/utils/exceptions.js"
import { PrivacyEnum } from "../../common/enums/privacy.enum.js"
import { RoleEnum } from "../../common/enums/role.enum.js"
import { removeFiles } from "../../common/utils/files.js"
import { commentRepo, followRepo, likeRepo, postRepo, userRepo } from "../../database/repo/index.js"

const authorPopulate = { path: "author", select: "firstName lastName username image" }

const idOf = (value) => String(value?._id ?? value)

const isAdmin = (viewer) => viewer?.role == RoleEnum.admin


const visibleLevels = async (viewer, authorId) => {
  if (isAdmin(viewer) || (viewer && idOf(viewer._id) == idOf(authorId))) {
    return Object.values(PrivacyEnum)
  }
  if (viewer) {
    let follows = await followRepo.exists({ filter: { follower: viewer._id, following: authorId } })
    if (follows) return [PrivacyEnum.public, PrivacyEnum.followers]
  }
  return [PrivacyEnum.public]
}

export const getViewablePost = async (viewer, postId, { populate } = {}) => {
  let post = await postRepo.findById({ id: postId, populate })
  if (!post) NotFoundException("post not found")

  let levels = await visibleLevels(viewer, post.author)
  if (!levels.includes(post.privacy)) NotFoundException("post not found")
  return post
}

const withViewerState = async (posts, viewer) => {
  let list = posts.map((p) => (typeof p.toJSON == "function" ? p.toJSON() : p))
  if (!viewer || list.length == 0) return list.map((p) => ({ ...p, isLiked: false }))

  let likes = await likeRepo.find({
    filter: { user: viewer._id, post: { $in: list.map((p) => p._id) } },
    projection: { post: 1 },
    options: { lean: true }
  })
  let liked = new Set(likes.map((l) => String(l.post)))
  return list.map((p) => ({ ...p, isLiked: liked.has(String(p._id)) }))
}

const paginatePosts = async ({ filter, page, limit, viewer }) => {
  let { result, meta } = await postRepo.pagination({
    filter,
    page,
    limit,
    sort: { createdAt: -1 },
    populate: authorPopulate
  })
  return { result: await withViewerState(result, viewer), meta }
}

// ---------------- posts ----------------

export const createPost = async (user, { content, privacy }, attachments) => {
  let post = await postRepo.create({
    data: {
      author: user._id,
      ...(content ? { content } : {}),
      ...(privacy !== undefined ? { privacy } : {}),
      attachments: attachments?.map((att) => att.path) ?? []
    }
  })
  await userRepo.updateOne({ filter: { _id: user._id }, update: { $inc: { postsCount: 1 } } })
  await post.populate(authorPopulate)
  return { ...post.toJSON(), isLiked: false }
}

export const getPost = async (user, { postId }) => {
  let post = await getViewablePost(user, postId, { populate: authorPopulate })
  let [data] = await withViewerState([post], user)
  return data
}

export const getFeed = async (user, { page, limit }) => {
  let follows = await followRepo.find({
    filter: { follower: user._id },
    projection: { following: 1 },
    options: { lean: true }
  })
  let followingIds = follows.map((f) => f.following)

  return await paginatePosts({
    filter: {
      $or: [
        { author: user._id },
        { author: { $in: followingIds }, privacy: { $in: [PrivacyEnum.public, PrivacyEnum.followers] } }
      ]
    },
    page,
    limit,
    viewer: user
  })
}

// كل البوستات العامة
export const getExplore = async (user, { page, limit }) => {
  return await paginatePosts({
    filter: { privacy: PrivacyEnum.public },
    page,
    limit,
    viewer: user
  })
}

export const getUserPosts = async (viewer, { userId }, { page, limit }) => {
  let author = await userRepo.findOne({
    filter: { _id: userId, confirmEmail: { $exists: true, $ne: null } },
    projection: { _id: 1 }
  })
  if (!author) NotFoundException("user not found")

  let levels = await visibleLevels(viewer, userId)
  return await paginatePosts({
    filter: { author: userId, privacy: { $in: levels } },
    page,
    limit,
    viewer
  })
}

export const updatePost = async (user, { postId }, { content, privacy }) => {
  let post = await postRepo.findOne({ filter: { _id: postId, author: user._id } })
  if (!post) NotFoundException("post not found")

  if (content !== undefined) {
    if (!content && post.attachments.length == 0) BadRequestException("post cant be empty")
    post.content = content || undefined
    post.editedAt = new Date()
  }
  if (privacy !== undefined) post.privacy = privacy

  await post.save()
  await post.populate(authorPopulate)
  let [data] = await withViewerState([post], user)
  return data
}

export const deletePost = async (user, { postId }) => {
  // صاحب البوست أو الأدمن
  let filter = isAdmin(user) ? { _id: postId } : { _id: postId, author: user._id }
  let post = await postRepo.findOneAndDelete({ filter })
  if (!post) NotFoundException("post not found")

  await Promise.all([
    commentRepo.deleteMany({ filter: { post: post._id } }),
    likeRepo.deleteMany({ filter: { post: post._id } }),
    userRepo.updateOne({ filter: { _id: post.author }, update: { $inc: { postsCount: -1 } } }),
    removeFiles(post.attachments)
  ])
  return { _id: post._id }
}

// ---------------- likes ----------------

export const toggleLike = async (user, { postId }) => {
  await getViewablePost(user, postId)

  let removed = await likeRepo.deleteOne({ filter: { user: user._id, post: postId } })
  if (removed.deletedCount > 0) {
    let post = await postRepo.findByIdAndUpdate({ id: postId, update: { $inc: { likesCount: -1 } } })
    return { liked: false, likesCount: post.likesCount }
  }

  try {
    await likeRepo.create({ data: { user: user._id, post: postId } })
  } catch (e) {
    // request تاني سبقنا وعمل اللايك
    if (e.code == 11000) {
      let post = await postRepo.findById({ id: postId, projection: { likesCount: 1 } })
      return { liked: true, likesCount: post.likesCount }
    }
    throw e
  }
  let post = await postRepo.findByIdAndUpdate({ id: postId, update: { $inc: { likesCount: 1 } } })
  return { liked: true, likesCount: post.likesCount }
}

export const getPostLikes = async (viewer, { postId }, { page, limit }) => {
  await getViewablePost(viewer, postId)
  let { result, meta } = await likeRepo.pagination({
    filter: { post: postId },
    page,
    limit,
    sort: { createdAt: -1 },
    populate: { path: "user", select: "firstName lastName username image" }
  })
  return { result: result.map((l) => l.user), meta }
}
