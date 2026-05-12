const Listing = require('../models/listing');
const ListingImage = require('../models/listingImage');
const Auction = require('../models/auction');
const UserProfile = require('../models/userProfile');
const SellerSubscription = require('../models/sellerSubscription');

exports.sellerDashboard = async (req, res) => {
  try {
    const profile = await UserProfile.findOne({ user: req.user._id }) || await UserProfile.create({ user: req.user._id });

    const listings = await Listing.find({ seller: req.user._id }).sort({ created_at: -1 });

    const Settlement = require('../models/settlement');
    const settlements = await Settlement.find({ seller: req.user._id, status: 'paid' });
    
    const stats = {
      total_listings: listings.length,
      approved: listings.filter(l => l.status === 'approved').length,
      pending: listings.filter(l => l.status === 'pending').length,
      rejected: listings.filter(l => l.status === 'rejected').length,
      total_sales: settlements.length,
      total_earnings: settlements.reduce((sum, s) => sum + parseFloat(s.seller_amount.toString()), 0)
    };

    const data = [];
    const now = new Date();

    for (const listing of listings) {
      const auction = await Auction.findOne({ listing: listing._id });
      let admin_price = null, increment = null, commission = null, duration = null, current_price = null, final_price = null;

      if (auction && auction.end_time && auction.end_time < now) final_price = parseFloat((auction.current_price || 0).toString());

      const imgs = await ListingImage.find({ listing: listing._id });
      const images = imgs.map(i => i.image).filter(Boolean);

      if (listing.status === 'approved' && auction) {
        admin_price = auction.admin_price ? parseFloat(auction.admin_price.toString()) : null;
        increment = auction.admin_increment ? parseFloat(auction.admin_increment.toString()) : null;
        commission = auction.admin_commission ? parseFloat(auction.admin_commission.toString()) : null;
        duration = auction.admin_duration_hours || null;
        current_price = auction.current_price ? parseFloat(auction.current_price.toString()) : null;
      }

      data.push({ id: listing._id, title: listing.title, status: listing.status, starting_price: parseFloat(listing.starting_price.toString()), current_price, admin_price, admin_increment: increment, admin_commission: commission, admin_duration_hours: duration, final_price, images, video: listing.video || null });
    }

    const subscription = await SellerSubscription.findOne({ user: req.user._id, is_active: true }).populate('plan');
    let subscription_data = null;
    if (subscription) {
      if (subscription.end_date && subscription.end_date < new Date()) {
        subscription.is_active = false;
        await subscription.save();
      } else {
        subscription_data = {
          plan: subscription.plan.name,
          end_date: subscription.end_date,
          used: subscription.listings_used,
          limit: subscription.plan.max_listings,
          remaining: subscription.plan.max_listings - subscription.listings_used,
        };
      }
    }

    const Wallet = require('../models/wallet');
    let wallet = await Wallet.findOne({ user: req.user._id });
    if (!wallet) wallet = await Wallet.create({ user: req.user._id });

    const SellerBankAccount = require('../models/sellerBankAccount');
    const bankAccount = await SellerBankAccount.findOne({ user: req.user._id });

    return res.json({
      stats,
      listings: data,
      is_seller: !!profile.is_seller,
      subscription: subscription_data,
      wallet: {
        available_balance: parseFloat(wallet.available_balance.toString()),
        hold_balance: parseFloat(wallet.hold_balance.toString()),
      },
      bank_account: bankAccount ? {
        account_holder: bankAccount.account_holder,
        bank_name: bankAccount.bank_name,
        account_number: bankAccount.account_number,
        ifsc: bankAccount.ifsc_code,
        upi: bankAccount.upi_id,
        is_verified: bankAccount.is_verified
      } : null
    });
  } catch (err) {
    console.error('sellerDashboard error', err);
    return res.status(500).json({ error: err.message });
  }
};

exports.createListing = async (req, res) => {
  try {
    const { title, description, category, starting_price, end_time_duration_hours, video, images } = req.body;

    // 1. Check subscription
    const subscription = await SellerSubscription.findOne({ user: req.user._id, is_active: true }).populate('plan');
    if (!subscription) {
      return res.status(403).json({ error: "You need an active subscription to create listings" });
    }

    if (subscription.plan.max_listings !== -1 && subscription.listings_used >= subscription.plan.max_listings) {
      return res.status(403).json({ error: "Subscription listing limit reached" });
    }

    // 2. Create listing
    const listing = await Listing.create({
      seller: req.user._id,
      title,
      description,
      category,
      video,
      starting_price,
      end_time_duration_hours
    });

    // 3. Save images
    if (images && Array.isArray(images)) {
      for (const img of images) {
        await ListingImage.create({ listing: listing._id, image: img });
      }
    }

    // 4. Update subscription usage
    subscription.listings_used += 1;
    await subscription.save();

    return res.json({ message: "Listing created successfully", listing_id: listing._id });
  } catch (err) {
    console.error('createListing error', err);
    return res.status(500).json({ error: err.message });
  }
};
