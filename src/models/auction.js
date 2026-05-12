const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const AuctionSchema = new Schema({
  listing: { type: Schema.Types.ObjectId, ref: 'Listing' },
  title: String,
  description: String,
  category: String,
  seller: { type: Schema.Types.ObjectId, ref: 'User' },
  starting_price: { type: mongoose.Types.Decimal128 },
  current_price: { type: mongoose.Types.Decimal128 },
  reserve_price: { type: mongoose.Types.Decimal128 },
  admin_price: { type: mongoose.Types.Decimal128 },
  admin_increment: { type: mongoose.Types.Decimal128 },
  admin_commission: { type: mongoose.Types.Decimal128 },
  admin_duration_hours: { type: Number },
  increment: { type: mongoose.Types.Decimal128, default: 100 },
  commission_rate: { type: mongoose.Types.Decimal128, default: 5 },
  duration: { type: Number, default: 24 },
  image: String,
  start_time: Date,
  end_time: Date,
  status: { type: String, enum: ['upcoming','live','ended','settled'], default: 'upcoming' },
  is_settled: { type: Boolean, default: false },
  winning_bid: { type: Schema.Types.ObjectId, ref: 'Bid' },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
});

AuctionSchema.methods.getMinNextBid = function() {
  const base = this.current_price || this.starting_price;
  const increment = this.admin_increment || this.increment;
  return Number(base) + Number(increment);
};

module.exports = mongoose.model('Auction', AuctionSchema);
