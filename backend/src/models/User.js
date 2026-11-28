import mongoose, { Schema } from 'mongoose';

// User schema
const UserSchema = new Schema(
  {
    githubId: { type: Number, required: true, unique: true },
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    avatar: { type: String, required: true },
    accessToken: { type: String, required: true },
    refreshToken: { type: String },
  },
  {
    timestamps: true,
  }
);

// Create and export the User model
export default mongoose.model('User', UserSchema);