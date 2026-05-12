const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const DepositSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: mongoose.Types.Decimal128, required: true },
  utr_number: { type: String, required: true },
  status: { type: String, enum: ['pending','review','approved','rejected'], default: 'pending' },
  proof_image: { type: String },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Deposit', DepositSchema);
