const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const UserProfileSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  phone: { type: String },
  role: { type: String, default: 'user' },
  status: { type: String, enum: ['pending','approved','rejected'], default: 'pending' },
  is_seller: { type: Boolean, default: false },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('UserProfile', UserProfileSchema);
