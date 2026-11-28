import mongoose, { Schema } from 'mongoose';

// Repository schema
const RepositorySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    githubRepoId: { type: Number, required: true, unique: true },
    name: { type: String, required: true },
    fullName: { type: String, required: true },
    description: { type: String },
    language: { type: String },
    stars: { type: Number, required: true, default: 0 },
    visibility: { type: String, enum: ['public', 'private'], required: true, default: 'public' },
    updatedAt: { type: Date, required: true },
    createdAt: { type: Date, required: true },
    cachedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true, // This adds createdAt and updatedAt for our schema (but note: we already have GitHub timestamps)
    // To avoid conflict, we can override or just let it be. We'll keep our own timestamps and let mongoose add its own (which we can ignore).
    // Alternatively, we can remove the timestamps and manage them ourselves. Let's remove the automatic timestamps and use our own.
  }
);

// Remove the default timestamps (we are handling them ourselves)
// Add a virtual `id` field that mirrors `_id` for API responses
RepositorySchema.set('timestamps', false);
RepositorySchema.set('toJSON', { virtuals: true });
RepositorySchema.set('toObject', { virtuals: true });
RepositorySchema.virtual('id').get(function () {
  return this._id.toHexString();
});

// Create and export the Repository model
export default mongoose.model('Repository', RepositorySchema);