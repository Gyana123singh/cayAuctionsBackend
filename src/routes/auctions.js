const express = require('express');
const router = express.Router();
const auctionCtrl = require('../controllers/auctionController');
const financeCtrl = require('../controllers/financeController');
const { requireAuth, requireAdmin, requireSeller } = require('../middleware/auth');
const sellerCtrl = require('../controllers/sellerController');
const subscriptionCtrl = require('../controllers/subscriptionController');

// Public
router.get('/auctions', auctionCtrl.getAuctions);
router.get('/auctions/:auction_id', auctionCtrl.auctionDetail);
router.get('/auctions/:auction_id/bids', auctionCtrl.bidHistory);
router.get('/home/featured', auctionCtrl.getFeaturedAuctions);
router.get('/home/live', auctionCtrl.getLiveAuctions);
router.get('/home/upcoming', auctionCtrl.getUpcomingAuctions);
router.get('/home/recently-sold', auctionCtrl.getRecentlySold);

// Auth required
router.get('/wallet', requireAuth, financeCtrl.getWallet);
router.get('/deposits', requireAuth, financeCtrl.getDeposits);
router.get('/deposit-history', requireAuth, financeCtrl.depositHistory);
router.get('/transactions', requireAuth, financeCtrl.getTransactions);
router.post('/deposit', requireAuth, financeCtrl.createDeposit);
router.post('/save-bank', requireAuth, financeCtrl.saveBank);
router.post('/bid', requireAuth, auctionCtrl.placeBid);

// Stripe Deposits
router.post('/stripe-deposit', requireAuth, financeCtrl.createStripeDeposit);
router.post('/verify-stripe-deposit', requireAuth, financeCtrl.verifyStripeDeposit);

// Listings
const listingCtrl = require('../controllers/listingController');
router.get('/listings', requireAuth, requireSeller, listingCtrl.getListings);
router.post('/listings/create', requireAuth, requireSeller, listingCtrl.createListing);

// Seller
router.get('/seller/dashboard', requireAuth, requireSeller, sellerCtrl.sellerDashboard);

// Admin
const adminCtrl = require('../controllers/adminController');
router.post('/admin/settle/:auction_id', requireAuth, requireAdmin, auctionCtrl.settleAuction);
router.get('/admin/listings', requireAuth, requireAdmin, adminCtrl.adminListings);
router.post('/admin/approve-listing/:listing_id', requireAuth, requireAdmin, adminCtrl.approveListing);
router.get('/admin/users', requireAuth, requireAdmin, adminCtrl.adminUsers);
router.post('/admin/users/:user_id/approve', requireAuth, requireAdmin, adminCtrl.approveUser);
router.post('/admin/users/:user_id/reject', requireAuth, requireAdmin, adminCtrl.rejectUser);
router.get('/admin/deposits', requireAuth, requireAdmin, adminCtrl.adminDeposits);
router.post('/admin/deposits/:deposit_id/approve', requireAuth, requireAdmin, adminCtrl.approveDeposit);
router.post('/admin/deposits/:deposit_id/reject', requireAuth, requireAdmin, adminCtrl.rejectDeposit);
router.get('/admin/settlements', requireAuth, requireAdmin, adminCtrl.adminSettlements);
router.post('/admin/plans/create', requireAuth, requireAdmin, adminCtrl.createPlan);
router.get('/admin/plans', requireAuth, requireAdmin, adminCtrl.getPlans);
router.delete('/admin/plans/:plan_id/delete', requireAuth, requireAdmin, adminCtrl.deletePlan);
router.put('/admin/plans/:plan_id/update', requireAuth, requireAdmin, adminCtrl.updatePlan);

router.get('/admin/bank', requireAuth, adminCtrl.adminBank);
router.post('/admin/bank', requireAuth, requireAdmin, adminCtrl.adminBank);
router.post('/admin/bank/:id/verify', requireAuth, requireAdmin, adminCtrl.verifyBank);
router.post('/admin/bank/:id/payout', requireAuth, requireAdmin, adminCtrl.paySeller);
router.get('/admin/seller-banks', requireAuth, requireAdmin, adminCtrl.adminSellerBanks);
// subscriptions
router.post('/buy-plan', requireAuth, subscriptionCtrl.buyPlan);
router.post('/activate-subscription', requireAuth, subscriptionCtrl.activateSubscription);
router.post('/verify-payment', subscriptionCtrl.verifyPayment);
router.get('/plans', subscriptionCtrl.publicPlans);

// admin extra
router.get('/admin/auctions', requireAuth, requireAdmin, adminCtrl.adminAuctions);
router.get('/admin/revenue-chart', requireAuth, requireAdmin, adminCtrl.revenueChart);
router.get('/admin/revenue', requireAuth, requireAdmin, adminCtrl.adminRevenue);
router.get('/admin/chat-stats', requireAuth, requireAdmin, adminCtrl.chatStats);

// reject listing
router.post('/admin/reject-listing/:listing_id', requireAuth, requireAdmin, adminCtrl.rejectListing);

// auto management
router.get('/auto-end-auctions', auctionCtrl.autoEndAuctions);
router.get('/refresh-auction-status', auctionCtrl.refreshAuctionStatus);
router.get('/auto-update-auctions', auctionCtrl.autoUpdateAuctions);

// withdraw flows
const WithdrawCtrl = require('../controllers/withdrawController');
router.post('/withdraw', requireAuth, WithdrawCtrl.requestWithdraw);
router.get('/admin/withdrawals', requireAuth, requireAdmin, WithdrawCtrl.adminWithdrawals);
router.post('/admin/withdraw/:id/approve', requireAuth, requireAdmin, WithdrawCtrl.approveWithdraw);
router.post('/admin/withdraw/:id/reject', requireAuth, requireAdmin, WithdrawCtrl.rejectWithdraw);


module.exports = router;
