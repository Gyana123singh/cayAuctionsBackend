const mongoose = require("mongoose");

const adminBankSchema = new mongoose.Schema(
  {
    account_holder: { type: String, default: "" },
    bank_name: { type: String, default: "" },
    account_number: { type: String, default: "" },
    ifsc_code: { type: String, default: "" },
    upi_id: { type: String, default: "" },
  },
  { timestamps: { updatedAt: "updated_at" } },
);

module.exports = mongoose.model("AdminBank", adminBankSchema);
