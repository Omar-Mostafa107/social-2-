import { ForbiddenException, NotFoundException } from "../../common/utils/exceptions.js"
import { RoleEnum } from "../../common/enums/role.enum.js"
import { commentRepo, postRepo } from "../../database/repo/index.js"
import { getViewablePost } from "../post/post.service.js"

const authorPopulate = { path: "author", select: "firstName lastName username image" }

export const createComment = async (user, { postId }, { content, parentId }) => {
  await getViewablePost(user, postId)

  let rootId = null
  if (parentId) {
    let parent = await commentRepo.findOne({ filter: { _id: parentId, post: postId } })
    if (!parent) NotFoundException("parent comment not found")
    rootId = parent.parent ?? parent._id
  }

  let comment = await commentRepo.create({
    data: { post: postId, author: user._id, content, parent: rootId }
  })

  await Promise.all([
    postRepo.updateOne({ filter: { _id: postId }, update: { $inc: { commentsCount: 1 } } }),
    ...(rootId ? [commentRepo.updateOne({ filter: { _id: rootId }, update: { $inc: { repliesCount: 1 } } })] : [])
  ])

  await comment.populate(authorPopulate)
  return comment
}
export const getComments = async (viewer, { postId }, { parentId, page, limit }) => {
  await getViewablePost(viewer, postId)

  return await commentRepo.pagination({
    filter: { post: postId, parent: parentId ?? null },
    page,
    limit,
    sort: { createdAt: parentId ? 1 : -1 },
    populate: authorPopulate
  })
}

export const updateComment = async (user, { postId, commentId }, { content }) => {
  let comment = await commentRepo.findOne({ filter: { _id: commentId, post: postId, author: user._id } })
  if (!comment) NotFoundException("comment not found")

  comment.content = content
  comment.editedAt = new Date()
  await comment.save()
  await comment.populate(authorPopulate)
  return comment
}

// صاحب التعليق أو صاحب البوست أو الأدمن
export const deleteComment = async (user, { postId, commentId }) => {
  let comment = await commentRepo.findOne({ filter: { _id: commentId, post: postId } })
  if (!comment) NotFoundException("comment not found")

  let post = await postRepo.findById({ id: postId, projection: { author: 1 } })
  if (!post) NotFoundException("post not found")

  let allowed = user.role == RoleEnum.admin
    || comment.author.equals(user._id)
    || post.author.equals(user._id)
  if (!allowed) ForbiddenException("you cant delete this comment")

  let removed = 1
  if (comment.parent) {
    await commentRepo.updateOne({ filter: { _id: comment.parent }, update: { $inc: { repliesCount: -1 } } })
  } else {
    let replies = await commentRepo.deleteMany({ filter: { parent: comment._id } })
    removed += replies.deletedCount
  }

  await commentRepo.deleteOne({ filter: { _id: comment._id } })
  await postRepo.updateOne({ filter: { _id: postId }, update: { $inc: { commentsCount: -removed } } })
  return { _id: comment._id, removed }
}
