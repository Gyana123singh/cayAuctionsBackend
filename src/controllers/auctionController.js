const mongoose = require('mongoose');
const Auction = require('../models/auction');
const Bid = require('../models/bid');
const Wallet = require('../models/wallet');
const Transaction = require('../models/transaction');
const Listing = require('../models/listing');
const ListingImage = require('../models/listingImage');
const Settlement = require('../models/settlement');
const { Decimal128 } = mongoose.Types;

exports.getAuctions = async (req, res) => {
  try {
    const auctions = await Auction.find({ listing: { $ne: null } }).populate('seller').populate('listing');
    return res.json(auctions);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.auctionDetail = async (req, res) => {
  try {
    const auction = await Auction.findById(req.params.auction_id).populate('listing');
    if (!auction) return res.status(404).json({ error: 'Auction not found' });

    const imgs = await ListingImage.find({ listing: auction.listing ? auction.listing._id : null });
    const images = imgs.map(i => i.image);

    const bids = await Bid.find({ auction: auction._id }).sort({ amount: -1 }).limit(2);
    const highest_bid = bids[0] ? parseFloat(bids[0].amount.toString()) : parseFloat(auction.starting_price.toString());
    const second_highest = bids[1] ? parseFloat(bids[1].amount.toString()) : parseFloat(auction.starting_price.toString());

    return res.json({
      id: auction._id,
      title: auction.title,
      current_price: highest_bid,
      starting_price: parseFloat(auction.starting_price.toString()),
      increment: parseFloat(auction.increment.toString()),
      previous_bid: second_highest,
      end_time: auction.end_time,
      images,
      video: auction.listing ? auction.listing.video : null
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

exports.bidHistory = async (req, res) => {
  try {
    const bids = await Bid.find({ auction: req.params.auction_id }).populate('user').sort({ created_at: -1 });
    return res.json(bids);
  } catch (err) {
    return res.status(404).json({ error: 'Bid history not found' });
  }
};

exports.placeBid = async (req, res) => {
  try {
    const auction_id = req.body.auction_id;
    const amountRaw = req.body.amount;
    if (!auction_id || !amountRaw) return res.status(400).json({ error: 'Missing auction_id or amount' });

    const amount = parseFloat(amountRaw);
    if (isNaN(amount) || amount <= 0) return res.status(400).json({ error: 'Invalid amount format' });

    const auction = await Auction.findById(auction_id);
    if (!auction) return res.status(404).json({ error: 'Auction not found' });

    let wallet = await Wallet.findOne({ user: req.user._id });
    if (!wallet) return res.status(404).json({ error: 'Wallet not found' });

    const now = new Date();
    if (auction.end_time <= now || !['live','upcoming'].includes(auction.status)) return res.status(400).json({ error: 'Auction not active' });

    const currentPrice = parseFloat((auction.current_price || auction.starting_price) || 0);
    const increment = parseFloat((auction.admin_increment || auction.increment) || 0);
    const minBid = currentPrice + increment;
    if (amount < minBid) return res.status(400).json({ error: `Minimum bid is ₹${minBid}` });

    const highestBid = await Bid.findOne({ auction: auction._id }).sort({ amount: -1 });
    if (highestBid && String(highestBid.user) === String(req.user._id)) return res.status(400).json({ error: 'You already have highest bid' });

    if (amount > parseFloat(wallet.available_balance.toString())) return res.status(400).json({ error: 'Insufficient funds' });

    // Release previous bid
    if (highestBid && String(highestBid.user) !== String(req.user._id)) {
      const prevWallet = await Wallet.findOne({ user: highestBid.user });
      prevWallet.hold_balance = mongooseDecimalSubtract(prevWallet.hold_balance, highestBid.amount);
      prevWallet.available_balance = mongooseDecimalAdd(prevWallet.available_balance, highestBid.amount);
      await prevWallet.save();

      await Transaction.create({ user: highestBid.user, transaction_type: 'bid_release', amount: highestBid.amount, reference_id: `bid_${highestBid._id}`, description: `Bid released on ${auction.title}` });
    }

    // Hold new bid
    wallet.available_balance = mongooseDecimalSubtract(wallet.available_balance, amount);
    wallet.hold_balance = mongooseDecimalAdd(wallet.hold_balance, amount);
    await wallet.save();

    await Transaction.create({ user: req.user._id, transaction_type: 'bid_hold', amount: amount, reference_id: `auction_${auction._id}`, description: `Bid placed on ${auction.title}` });

    const bid = await Bid.create({ user: req.user._id, auction: auction._id, amount });

    auction.current_price = amount;
    auction.status = 'live';
    await auction.save();

    return res.json({ message: 'Bid placed successfully', current_price: auction.current_price.toString(), previous_bid: currentPrice.toString(), min_next_bid: (parseFloat(auction.current_price.toString()) + increment).toString() });
  } catch (err) {
    console.error('Place bid error', err);
    return res.status(500).json({ error: err.message });
  }
};

// Helpers for Decimal128 arithmetic using strings
function mongooseDecimalAdd(a, b) {
  const aNum = parseFloat(a ? a.toString() : 0);
  const bNum = parseFloat(b ? b.toString() : 0);
  return mongoose.Types.Decimal128.fromString(String(aNum + bNum));
}

function mongooseDecimalSubtract(a, b) {
  const aNum = parseFloat(a ? a.toString() : 0);
  const bNum = parseFloat(b ? b.toString() : 0);
  return mongoose.Types.Decimal128.fromString(String(aNum - bNum));
}



exports.settleAuction = async (req, res) => {
  try {
    const auction = await Auction.findOne({ _id: req.params.auction_id, status: 'ended' });
    if (!auction) return res.status(404).json({ error: 'Auction not found' });
    if (auction.is_settled) return res.status(400).json({ error: 'Already settled' });

    const highestBid = await Bid.findOne({ auction: auction._id }).sort({ amount: -1 });
    if (!highestBid) return res.status(400).json({ error: 'No bids' });

    const commissionRate = parseFloat((auction.admin_commission || 0).toString());
    const winningAmount = parseFloat(highestBid.amount.toString());
    const commission = (winningAmount * (commissionRate / 100));
    const sellerAmount = winningAmount - commission;

    // Buyer wallet hold release
    const buyerWallet = await Wallet.findOne({ user: highestBid.user });
    buyerWallet.hold_balance = mongooseDecimalSubtract(buyerWallet.hold_balance, winningAmount);
    await buyerWallet.save();

    // Seller wallet credit
    let sellerWallet = await Wallet.findOne({ user: auction.seller });
    if (!sellerWallet) sellerWallet = await Wallet.create({ user: auction.seller });
    sellerWallet.available_balance = mongooseDecimalAdd(sellerWallet.available_balance, sellerAmount);
    await sellerWallet.save();

    // Mark settlement record (simple)
    await Settlement.create({ 
      auction: auction._id, 
      seller: auction.seller, 
      buyer: highestBid.user, 
      winning_amount: mongoose.Types.Decimal128.fromString(String(winningAmount)), 
      commission: mongoose.Types.Decimal128.fromString(String(commission)), 
      seller_amount: mongoose.Types.Decimal128.fromString(String(sellerAmount)) 
    });

    auction.is_settled = true;
    auction.winning_bid = highestBid._id;
    auction.status = 'settled';
    await auction.save();

    await Transaction.create({ user: highestBid.user, transaction_type: 'auction_win_hold', amount: -winningAmount, reference_id: `auction_${auction._id}`, description: 'Auction settled' });
    await Transaction.create({ user: auction.seller, transaction_type: 'seller_earning', amount: sellerAmount, reference_id: `auction_${auction._id}`, description: `Earning from ${auction.title}` });

    return res.json({ message: 'Auction settled', seller_amount: sellerAmount });
  } catch (err) {
    console.error('Settle auction error', err);
    return res.status(500).json({ error: err.message });
  }
};

exports.refreshAuctionStatus = async (req, res) => {
  try {
    const now = new Date();
    const auctions = await Auction.find();
    for (const a of auctions) {
      if (a.start_time > now) a.status = "upcoming";
      else if (a.start_time <= now && now <= a.end_time) a.status = "live";
      else a.status = "ended";
      await a.save();
    }
    return res.json({ message: "updated" });
  } catch (err) { return res.status(500).json({ error: err.message }); }
};

exports.autoUpdateAuctions = async (req, res) => {
  try {
    const now = new Date();
    await Auction.updateMany({ status: "upcoming", start_time: { $lte: now } }, { status: "live" });
    await Auction.updateMany({ status: "live", end_time: { $lte: now } }, { status: "ended" });
    return res.json({ message: "Auction status updated" });
  } catch (err) { return res.status(500).json({ error: err.message }); }
};

exports.autoEndAuctions = async (req, res) => {
  try {
    const now = new Date();

    // Mark as ended
    await Auction.updateMany(
      { end_time: { $lt: now }, status: { $in: ["live", "upcoming"] } },
      { status: "ended" }
    );

    // Settlement
    const auctions = await Auction.find({
      end_time: { $lt: now },
      status: "ended",
      is_settled: false
    });

    let processed = 0, skipped = 0, errors = 0;

    for (const auction of auctions) {
      try {
        const highestBid = await Bid.findOne({ auction: auction._id }).sort({ amount: -1 });

        if (!highestBid) {
          auction.is_settled = true;
          await auction.save();
          skipped++;
          continue;
        }

        const finalPrice = parseFloat(highestBid.amount.toString());
        const commissionRate = parseFloat((auction.admin_commission || auction.commission_rate || 0).toString());
        const commission = (finalPrice * commissionRate) / 100;
        const sellerAmount = finalPrice - commission;

        // Buyer wallet release hold
        const buyerWallet = await Wallet.findOne({ user: highestBid.user });
        if (buyerWallet) {
          buyerWallet.hold_balance = mongooseDecimalSubtract(buyerWallet.hold_balance, finalPrice);
          await buyerWallet.save();
        }

        // Seller wallet credit
        let sellerWallet = await Wallet.findOne({ user: auction.seller });
        if (!sellerWallet) sellerWallet = await Wallet.create({ user: auction.seller });
        sellerWallet.available_balance = mongooseDecimalAdd(sellerWallet.available_balance, sellerAmount);
        await sellerWallet.save();

        await Settlement.create({
          auction: auction._id,
          seller: auction.seller,
          buyer: highestBid.user,
          winning_amount: mongoose.Types.Decimal128.fromString(String(finalPrice)),
          commission: mongoose.Types.Decimal128.fromString(String(commission)),
          seller_amount: mongoose.Types.Decimal128.fromString(String(sellerAmount))
        });

        await Transaction.create({ user: highestBid.user, transaction_type: 'auction_win_hold', amount: -finalPrice, reference_id: `auction_${auction._id}`, description: "Auction settled" });
        await Transaction.create({ user: auction.seller, transaction_type: 'seller_earning', amount: sellerAmount, reference_id: `auction_${auction._id}`, description: `Earning from ${auction.title}` });

        auction.is_settled = true;
        auction.status = "settled";
        auction.winning_bid = highestBid._id;
        await auction.save();

        processed++;
      } catch (err) {
        console.error("autoEndAuction error for", auction._id, err);
        errors++;
      }
    }

    return res.json({ message: "Auction process completed", processed, skipped, errors });
  } catch (err) { return res.status(500).json({ error: err.message }); }
};

exports.getFeaturedAuctions = async (req, res) => {
  try {
    const auctions = await Auction.find({ status: 'live' }).populate('listing').limit(6);
    const data = await Promise.all(auctions.map(async (a) => {
      const imgs = await ListingImage.find({ listing: a.listing?._id });
      const images = imgs.map(i => i.image);
      return {
        id: a._id,
        title: a.title,
        status: a.status,
        currentBid: parseFloat(a.current_price?.toString() || a.starting_price?.toString() || 0),
        image: images[0] || '/placeholder.jpg',
        images: images,
        description: a.listing?.description,
        location: a.listing?.location || "Cayman Islands",
        beds: a.listing?.beds || 0,
        baths: a.listing?.baths || 0,
        sqft: a.listing?.sqft || "N/A",
        category: a.listing?.category
      };
    }));
    return res.json(data);
  } catch (err) { return res.status(500).json({ error: err.message }); }
};

exports.getLiveAuctions = async (req, res) => {
  try {
    const auctions = await Auction.find({ status: 'live' }).populate('listing');
    const data = await Promise.all(auctions.map(async (a) => {
      const imgs = await ListingImage.find({ listing: a.listing?._id });
      return {
        id: a._id,
        title: a.title,
        status: a.status,
        current_price: parseFloat(a.current_price?.toString() || a.starting_price?.toString() || 0),
        starting_price: parseFloat(a.starting_price?.toString() || 0),
        images: imgs.map(i => i.image),
        listing: a.listing
      };
    }));
    return res.json(data);
  } catch (err) { return res.status(500).json({ error: err.message }); }
};

exports.getUpcomingAuctions = async (req, res) => {
  try {
    const auctions = await Auction.find({ status: 'upcoming' }).populate('listing');
    const data = await Promise.all(auctions.map(async (a) => {
      const imgs = await ListingImage.find({ listing: a.listing?._id });
      return {
        id: a._id,
        title: a.title,
        status: a.status,
        starting_price: parseFloat(a.starting_price?.toString() || 0),
        images: imgs.map(i => i.image),
        listing: a.listing
      };
    }));
    return res.json(data);
  } catch (err) { return res.status(500).json({ error: err.message }); }
};

exports.getRecentlySold = async (req, res) => {
  try {
    const auctions = await Auction.find({ status: { $in: ['ended', 'settled'] } }).populate('listing').sort({ end_time: -1 }).limit(8);
    const data = await Promise.all(auctions.map(async (a) => {
      const imgs = await ListingImage.find({ listing: a.listing?._id });
      return {
        id: a._id,
        title: a.title,
        status: a.status,
        current_price: parseFloat(a.current_price?.toString() || a.starting_price?.toString() || 0),
        images: imgs.map(i => i.image),
        listing: a.listing
      };
    }));
    return res.json(data);
  } catch (err) { return res.status(500).json({ error: err.message }); }
};
