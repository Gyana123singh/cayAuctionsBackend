const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const TransactionSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  transaction_type: { type: String, required: true },
  amount: { type: mongoose.Types.Decimal128, required: true },
  auction: { type: Schema.Types.ObjectId, ref: 'Auction' },
  bid: { type: Schema.Types.ObjectId, ref: 'Bid' },
  reference_id: { type: String },
  description: { type: String },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Transaction', TransactionSchema);
