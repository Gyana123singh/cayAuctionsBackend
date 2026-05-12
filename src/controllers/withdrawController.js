const mongoose = require('mongoose');
const WithdrawRequest = require('../models/withdrawRequest');
const Wallet = require('../models/wallet');
const Transaction = require('../models/transaction');

exports.requestWithdraw = async (req, res) => {
  try {
    const amount = parseFloat(req.body.amount);
    if (!amount || amount <= 0) return res.status(400).json({ error: 'Invalid amount' });

    const wallet = await Wallet.findOne({ user: req.user._id });
    if (!wallet) return res.status(404).json({ error: 'Wallet not found' });

    if (amount > parseFloat(wallet.available_balance.toString())) return res.status(400).json({ error: 'Insufficient funds' });

    // reduce available and increase hold
    wallet.available_balance = mongoose.Types.Decimal128.fromString(String(parseFloat(wallet.available_balance.toString()) - amount));
    wallet.hold_balance = mongoose.Types.Decimal128.fromString(String(parseFloat(wallet.hold_balance.toString()) + amount));
    await wallet.save();

    await WithdrawRequest.create({ user: req.user._id, amount });

    return res.json({ message: 'Withdrawal requested' });
  } catch (err) { return res.status(500).json({ error: err.message }); }
};

exports.adminWithdrawals = async (req, res) => {
  try {
    const qs = await WithdrawRequest.find().populate('user').sort({ created_at: -1 });
    const data = qs.map(w => ({ id: w._id, username: w.user.username, email: w.user.email, amount: parseFloat(w.amount.toString()), status: w.status, created_at: w.created_at }));
    return res.json(data);
  } catch (err) { return res.status(500).json({ error: err.message }); }
};

exports.approveWithdraw = async (req, res) => {
  try {
    const id = req.params.id;
    const reqDoc = await WithdrawRequest.findById(id);
    if (!reqDoc) return res.status(404).json({ error: 'Withdraw request not found' });
    if (reqDoc.status !== 'pending') return res.status(400).json({ error: 'Already processed' });

    // mark approved
    reqDoc.status = 'approved'; await reqDoc.save();

    const wallet = await Wallet.findOne({ user: reqDoc.user });
    if (wallet) {
      // Remove from hold (money leaves system)
      wallet.hold_balance = mongoose.Types.Decimal128.fromString(String(parseFloat(wallet.hold_balance.toString()) - parseFloat(reqDoc.amount.toString())));
      await wallet.save();
    }

    // create transaction record
    await Transaction.create({ user: reqDoc.user, transaction_type: 'payout', amount: -parseFloat(reqDoc.amount.toString()), reference_id: `withdraw_${reqDoc._id}`, description: 'Payout to user' });

    return res.json({ message: 'Withdraw approved' });
  } catch (err) { return res.status(500).json({ error: err.message }); }
};

exports.rejectWithdraw = async (req, res) => {
  try {
    const id = req.params.id;
    const reqDoc = await WithdrawRequest.findById(id);
    if (!reqDoc) return res.status(404).json({ error: 'Withdraw request not found' });
    if (reqDoc.status !== 'pending') return res.status(400).json({ error: 'Already processed' });

    reqDoc.status = 'rejected'; await reqDoc.save();

    // return funds to user wallet
    const wallet = await Wallet.findOne({ user: reqDoc.user });
    if (wallet) {
      wallet.hold_balance = mongoose.Types.Decimal128.fromString(String(parseFloat(wallet.hold_balance.toString()) - parseFloat(reqDoc.amount.toString())));
      wallet.available_balance = mongoose.Types.Decimal128.fromString(String(parseFloat(wallet.available_balance.toString()) + parseFloat(reqDoc.amount.toString())));
      await wallet.save();
    }

    return res.json({ message: 'Withdraw rejected and funds returned' });
  } catch (err) { return res.status(500).json({ error: err.message }); }
};
