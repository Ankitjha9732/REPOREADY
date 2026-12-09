import mongoose, { Schema } from 'mongoose';

// Daily per-user counter for AI-backed operations.
const AiUsageSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    day: { type: String, required: true }, // UTC date, YYYY-MM-DD
    count: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);

AiUsageSchema.index({ userId: 1, day: 1 }, { unique: true });

export default mongoose.model('AiUsage', AiUsageSchema);
