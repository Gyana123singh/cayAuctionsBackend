const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const WithdrawRequestSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  amount: { type: mongoose.Types.Decimal128 },
  status: { type: String, enum: ['pending','approved','rejected'], default: 'pending' },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('WithdrawRequest', WithdrawRequestSchema);
