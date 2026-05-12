const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const BidSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  auction: { type: Schema.Types.ObjectId, ref: 'Auction', required: true },
  amount: { type: mongoose.Types.Decimal128, required: true },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Bid', BidSchema);
