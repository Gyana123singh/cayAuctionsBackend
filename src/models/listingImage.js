const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const ListingImageSchema = new Schema({
  listing: { type: Schema.Types.ObjectId, ref: 'Listing' },
  image: { type: String },
});

module.exports = mongoose.model('ListingImage', ListingImageSchema);
