const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const UserSchema = new Schema({
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  is_active: { type: Boolean, default: false },
  is_staff: { type: Boolean, default: false },
  date_joined: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', UserSchema);
