const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const SettlementSchema = new Schema({
  auction: { type: Schema.Types.ObjectId, ref: 'Auction' },
  seller: { type: Schema.Types.ObjectId, ref: 'User' },
  buyer: { type: Schema.Types.ObjectId, ref: 'User' },
  winning_amount: { type: mongoose.Types.Decimal128 },
  commission: { type: mongoose.Types.Decimal128 },
  seller_amount: { type: mongoose.Types.Decimal128 },
  status: { type: String, enum: ['pending','paid'], default: 'pending' },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Settlement', SettlementSchema);
