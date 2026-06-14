/**
 * ─────────────────────────────────────────────
 *  GME Backend │ src/models/Listing.js
 *  Listing schema – voiture | piece | mecanique | consultation
 *  Dynamic "details" sub-document varies by category
 * ─────────────────────────────────────────────
 */

const mongoose = require('mongoose');

// ── Moroccan cities ───────────────────────────────────────────────────────
const MOROCCAN_CITIES = [
  'Casablanca', 'Rabat', 'Marrakech', 'Fès', 'Tanger', 'Agadir',
  'Meknès', 'Oujda', 'Kénitra', 'Tétouan', 'Safi', 'Mohammedia',
  'El Jadida', 'Béni Mellal', 'Nador', 'Taza', 'Settat', 'Larache',
  'Khouribga', 'Ouarzazate', 'Dakhla', 'Laayoune', 'Essaouira',
  'Errachidia', 'Ifrane', 'Chefchaouen', 'Al Hoceïma',
];

// ── Details sub-schemas (one per category) ────────────────────────────────

// voiture
const VoitureDetailsSchema = new mongoose.Schema({
  brand:    { type: String, required: true, trim: true },
  model:    { type: String, required: true, trim: true },
  year:     { type: Number, required: true, min: 1960, max: new Date().getFullYear() + 1 },
  mileage:  { type: Number, required: true, min: 0 },
  fuelType: { type: String, enum: ['Diesel', 'Essence', 'Hybride', 'Électrique'], required: true },
  price:    { type: Number, required: true, min: 0 },
}, { _id: false });

// piece
const PieceDetailsSchema = new mongoose.Schema({
  partCategory:  { type: String, required: true, trim: true }, // e.g. Freinage, Moteur
  compatibility: { type: String, required: true, trim: true }, // e.g. Renault Clio
  condition:     { type: String, enum: ['Nouveau', 'Occasion'], required: true },
  price:         { type: Number, required: true, min: 0 },
}, { _id: false });

// mecanique / consultation (shared structure)
const ServiceDetailsSchema = new mongoose.Schema({
  garageLocation:       { type: String, required: true, trim: true },
  specialization:       { type: String, required: true, trim: true }, // e.g. Boîte automatique, Diagnostic
  pricePerConsultation: { type: Number, required: true, min: 0 },
  contactPhone:         {
    type:  String,
    required: true,
    match: [/^(?:\+212|0)[5-7]\d{8}$/, 'Please enter a valid Moroccan phone number'],
  },
}, { _id: false });

// ── Main Listing Schema ───────────────────────────────────────────────────
const ListingSchema = new mongoose.Schema(
  {
    user: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: [true, 'Listing must belong to a user'],
    },

    title: {
      type:      String,
      required:  [true, 'Title is required'],
      trim:      true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },

    description: {
      type:      String,
      required:  [true, 'Description is required'],
      trim:      true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },

    city: {
      type:     String,
      required: [true, 'City is required'],
      enum: {
        values:  MOROCCAN_CITIES,
        message: `City must be one of the supported Moroccan cities`,
      },
    },

    images: {
      type:    [String], // array of URLs (or base64 strings / S3 keys)
      default: [],
      validate: {
        validator: (arr) => arr.length <= 10,
        message:   'A listing can have at most 10 images',
      },
    },

    category: {
      type:     String,
      required: [true, 'Category is required'],
      enum: {
        values:  ['voiture', 'piece', 'mecanique', 'consultation'],
        message: 'Category must be one of: voiture, piece, mecanique, consultation',
      },
    },

    // Dynamic details – validated in controller based on category
    details: {
      type:     mongoose.Schema.Types.Mixed,
      required: [true, 'Listing details are required'],
    },

    isActive: {
      type:    Boolean,
      default: true,
    },

    views: {
      type:    Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    toJSON:  { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ── Indexes for fast filtering ────────────────────────────────────────────
ListingSchema.index({ category: 1 });
ListingSchema.index({ city: 1 });
ListingSchema.index({ user: 1 });
ListingSchema.index({ category: 1, city: 1 });
ListingSchema.index({ createdAt: -1 });

// ── Virtual helpers ───────────────────────────────────────────────────────
// Returns which sub-schema applies to a listing (useful for population)
ListingSchema.virtual('categoryLabel').get(function () {
  const map = {
    voiture:      'Voiture',
    piece:        'Pièce de Rechange',
    mecanique:    'Service Mécanique',
    consultation: 'Consultation',
  };
  return map[this.category] || this.category;
});

// ── Static: allowed cities list (useful from controllers) ─────────────────
ListingSchema.statics.CITIES = MOROCCAN_CITIES;

// ── Static: validate details object by category ───────────────────────────
ListingSchema.statics.validateDetails = function (category, details) {
  const errors = [];

  if (category === 'voiture') {
    if (!details.brand)    errors.push('details.brand is required for voiture');
    if (!details.model)    errors.push('details.model is required for voiture');
    if (!details.year)     errors.push('details.year is required for voiture');
    if (details.mileage === undefined) errors.push('details.mileage is required for voiture');
    if (!details.fuelType) errors.push('details.fuelType is required for voiture');
    if (details.price === undefined)   errors.push('details.price is required for voiture');
    if (!['Diesel', 'Essence', 'Hybride', 'Électrique'].includes(details.fuelType)) {
      errors.push('details.fuelType must be Diesel, Essence, Hybride, or Électrique');
    }
  }

  if (category === 'piece') {
    if (!details.partCategory)  errors.push('details.partCategory is required for piece');
    if (!details.compatibility) errors.push('details.compatibility is required for piece');
    if (!details.condition)     errors.push('details.condition is required for piece');
    if (details.price === undefined) errors.push('details.price is required for piece');
    if (!['Nouveau', 'Occasion'].includes(details.condition)) {
      errors.push('details.condition must be Nouveau or Occasion');
    }
  }

  if (category === 'mecanique' || category === 'consultation') {
    if (!details.garageLocation)       errors.push('details.garageLocation is required');
    if (!details.specialization)       errors.push('details.specialization is required');
    if (details.pricePerConsultation === undefined) errors.push('details.pricePerConsultation is required');
    if (!details.contactPhone)         errors.push('details.contactPhone is required');
    const phoneRegex = /^(?:\+212|0)[5-7]\d{8}$/;
    if (details.contactPhone && !phoneRegex.test(details.contactPhone)) {
      errors.push('details.contactPhone must be a valid Moroccan number (+212XXXXXXXXX or 06/07XXXXXXXX)');
    }
  }

  return errors;
};

// ── Clean __v from JSON output ─────────────────────────────────────────────
ListingSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Listing', ListingSchema);
