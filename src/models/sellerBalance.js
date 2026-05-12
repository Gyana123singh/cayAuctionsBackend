const mongoose = require("mongoose");
const { Decimal128 } = mongoose.Schema.Types;

const sellerBalanceSchema = new mongoose.Schema(
  {
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    total_earned: { type: Decimal128, default: "0" },
    pending_payout: { type: Decimal128, default: "0" },
  },
  { timestamps: { updatedAt: "updated_at" } },
);

module.exports = mongoose.model("SellerBalance", sellerBalanceSchema);
