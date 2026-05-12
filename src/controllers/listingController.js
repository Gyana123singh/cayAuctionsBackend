const Listing = require('../models/listing');
const ListingImage = require('../models/listingImage');
const SellerSubscription = require('../models/sellerSubscription');
const SubscriptionPlan = require('../models/subscriptionPlan');
const UserProfile = require('../models/userProfile');
const { Decimal128 } = require('mongoose').Types;

exports.createListing = async (req, res) => {
  try {
    const { title, description, category, starting_price, reserve_price, end_time_duration_hours, video, images } = req.body;

    if (!title || !description || !category || !starting_price || !end_time_duration_hours) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const profile = await UserProfile.findOne({ user: req.user._id });
    if (!profile || !profile.is_seller) return res.status(403).json({ error: 'You are not a seller. Please subscribe first.' });

    const subscription = await SellerSubscription.findOne({ user: req.user._id, is_active: true }).populate('plan');
    if (!subscription) return res.status(403).json({ error: 'No active subscription' });
    if (subscription.end_date && subscription.end_date < new Date()) {
      subscription.is_active = false; await subscription.save();
      return res.status(403).json({ error: 'Subscription expired' });
    }
    if (subscription.listings_used >= subscription.plan.max_listings) return res.status(403).json({ error: 'Listing limit reached' });

    const listing = await Listing.create({
      seller: req.user._id,
      title,
      description,
      category,
      starting_price: Decimal128.fromString(String(starting_price)),
      reserve_price: reserve_price ? Decimal128.fromString(String(reserve_price)) : null,
      end_time_duration_hours,
      status: 'pending',
      video: video || null
    });

    // images may be an array of URLs
    if (images && Array.isArray(images)) {
      for (const img of images.slice(0,5)) {
        await ListingImage.create({ listing: listing._id, image: img });
      }
    }

    subscription.listings_used += 1;
    await subscription.save();

    return res.status(201).json({ message: 'Listing submitted successfully', listing_id: listing._id, status: listing.status, remaining_listings: subscription.plan.max_listings - subscription.listings_used });
  } catch (err) {
    console.error('createListing error', err);
    return res.status(500).json({ error: 'Something went wrong', details: err.message });
  }
};

exports.getListings = async (req, res) => {
  try {
    const listings = await Listing.find({ seller: req.user._id }).sort({ created_at: -1 });
    // attach images
    const result = [];
    for (const l of listings) {
      const imgs = await ListingImage.find({ listing: l._id }).limit(5);
      result.push({ ...l.toObject(), images: imgs.map(i=>i.image) });
    }
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
