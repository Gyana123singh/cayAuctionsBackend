const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const WalletSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  available_balance: { type: mongoose.Types.Decimal128, default: 0 },
  hold_balance: { type: mongoose.Types.Decimal128, default: 0 },
  updated_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Wallet', WalletSchema);
