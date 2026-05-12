const mongoose = require("mongoose");

const sellerBankAccountSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      unique: true,
      required: true,
    },
    account_holder: { type: String, required: true },
    bank_name: { type: String, required: true },
    account_number: { type: String, required: true },
    ifsc_code: { type: String, required: true },
    upi_id: { type: String },
    is_verified: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: "created_at" } },
);

module.exports = mongoose.model("SellerBankAccount", sellerBankAccountSchema);
