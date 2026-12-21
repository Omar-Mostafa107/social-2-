import mongoose from "mongoose";
import {GenderEnum} from "./../../common/enums/gender.enum.js"
import { RoleEnum } from "../../common/enums/role.enum.js";
import { ProviderEnum } from "../../common/enums/provider.enum.js";
import { baseOptions } from "./schemaOptions.js";


const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    maxLength: 50,
    trim: true,
    required: true
  },
  lastName: {
    type: String,
    maxLength: 50,
    trim: true,
    default: ""
  },

  username: {
    type: String,
    minLength: 3,
    maxLength: 30,
    lowercase: true,
    trim: true,
    required: true,
    unique: true
  },
  email: {
    type: String,
    maxLength: 100,
    minLength: 2,
    lowercase: true,
    trim: true,
    required: true,
    unique:true
  },
  bio: {
    type: String,
    maxLength: 160,
    trim: true,
    default: ""
  },
  gender : {
    type : Number,
    enum : Object.values(GenderEnum),
    default : GenderEnum.male
  },
  password:{
    type:String,
    required:function(){
      return this.provider == ProviderEnum.system
    },
  },
  phone:{
    type:String
  },
  role : {
    type : Number,
    enum : Object.values(RoleEnum),
    default : RoleEnum.user
  },
  provider:{
    type : Number,
    enum : Object.values(ProviderEnum),
    default: ProviderEnum.system
  },
  image:String,
  coverImage:String,

 
  followersCount: { type: Number, default: 0, min: 0 },
  followingCount: { type: Number, default: 0, min: 0 },
  postsCount: { type: Number, default: 0, min: 0 },

  confirmEmail : Date,
  changeCredenitalsAt : Date
}, {
  ...baseOptions,
  autoIndex: true,
  toJSON: {
    virtuals: true,
    transform: (doc, ret) => {
      delete ret.password
      delete ret.__v
      delete ret.id
      delete ret.changeCredenitalsAt
      return ret
    }
  }
})

userSchema.virtual("fullName").set(function(value){
  let [firstName , ...rest] = value.trim().split(/\s+/)
  this.firstName = firstName
  this.lastName = rest.join(" ")
}).get(function(){
  return `${this.firstName} ${this.lastName}`.trim()
})

export const userModel = mongoose.model("User" , userSchema)
