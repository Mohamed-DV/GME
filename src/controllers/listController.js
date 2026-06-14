/**
 * ─────────────────────────────────────────────
 *  GME Backend │ src/controllers/listController.js
 *  Listings CRUD – voiture | piece | mecanique | consultation
 *  Related to GME automotive platform frontend
 * ─────────────────────────────────────────────
 */

const mongoose = require('mongoose');
const Listing  = require('../models/Listing');

// ─────────────────────────────────────────────
//  POST /api/listings
// ─────────────────────────────────────────────
/**
 * @desc    Create a new listing (provider only)
 * @route   POST /api/listings
 * @access  Private (isAuth)
 * @body    { title, description, city, images?, category, details }
 */
const createListing = async (req, res, next) => {
  try {
    const { title, description, city, images, category, details } = req.body;

    // ── 1. Required field presence ────────────────────────────────────────
    if (!title || !description || !city || !category || !details) {
      return res.status(400).json({
        success: false,
        message: 'title, description, city, category, and details are all required.',
      });
    }

    // ── 2. Validate the dynamic details object against the category ───────
    const detailErrors = Listing.validateDetails(category, details);
    if (detailErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Details validation failed.',
        errors:  detailErrors.map((e) => ({ field: e, message: e })),
      });
    }

    // ── 3. Create and save ────────────────────────────────────────────────
    const listing = await Listing.create({
      user:        req.user._id,
      title:       title.trim(),
      description: description.trim(),
      city,
      images:      images || [],
      category,
      details,
    });

    // Populate user info for the response
    await listing.populate('user', 'name email role');

    res.status(201).json({
      success:  true,
      message:  'Listing created successfully.',
      listing,
    });

  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────
//  GET /api/listings
// ─────────────────────────────────────────────
/**
 * @desc    Get all active listings with optional filters
 * @route   GET /api/listings
 * @access  Public
 * @query   category, city, page, limit, sort
 *
 * Examples:
 *   GET /api/listings
 *   GET /api/listings?category=voiture&city=Casablanca
 *   GET /api/listings?category=piece&page=2&limit=12
 *   GET /api/listings?sort=price_asc   (only for voiture/piece)
 */
const getListings = async (req, res, next) => {
  try {
    const {
      category,
      city,
      page  = 1,
      limit = 12,
      sort  = 'newest',
    } = req.query;

    // ── Build filter object ───────────────────────────────────────────────
    const filter = { isActive: true };

    if (category) {
      const VALID_CATS = ['voiture', 'piece', 'mecanique', 'consultation'];
      if (!VALID_CATS.includes(category)) {
        return res.status(400).json({
          success: false,
          message: `Invalid category. Must be one of: ${VALID_CATS.join(', ')}`,
        });
      }
      filter.category = category;
    }

    if (city) {
      // Case-insensitive city match against allowed list
      const VALID_CITIES = Listing.schema.path('city').enumValues;
      const matchedCity = VALID_CITIES.find(
        (c) => c.toLowerCase() === city.toLowerCase()
      );
      if (!matchedCity) {
        return res.status(400).json({
          success: false,
          message: `City "${city}" is not in the supported Moroccan cities list.`,
        });
      }
      filter.city = matchedCity;
    }

    // ── Sort options ──────────────────────────────────────────────────────
    const sortMap = {
      newest:    { createdAt: -1 },
      oldest:    { createdAt:  1 },
      price_asc: { 'details.price':  1 },
      price_desc:{ 'details.price': -1 },
      views:     { views: -1 },
    };
    const sortQuery = sortMap[sort] || sortMap.newest;

    // ── Pagination ────────────────────────────────────────────────────────
    const pageNum   = Math.max(1, parseInt(page,  10) || 1);
    const limitNum  = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
    const skip      = (pageNum - 1) * limitNum;

    // ── Execute query ─────────────────────────────────────────────────────
    const [listings, total] = await Promise.all([
      Listing
        .find(filter)
        .sort(sortQuery)
        .skip(skip)
        .limit(limitNum)
        .populate('user', 'name email')
        .lean(),
      Listing.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limitNum);

    res.status(200).json({
      success: true,
      total,
      page:       pageNum,
      totalPages,
      limit:      limitNum,
      count:      listings.length,
      listings,
    });

  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────
//  GET /api/listings/:id
// ─────────────────────────────────────────────
/**
 * @desc    Get single listing by ID (increments view count)
 * @route   GET /api/listings/:id
 * @access  Public
 */
const getListingById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid listing ID.' });
    }

    // Increment views atomically and return updated doc
    const listing = await Listing
      .findOneAndUpdate(
        { _id: id, isActive: true },
        { $inc: { views: 1 } },
        { new: true }
      )
      .populate('user', 'name email');

    if (!listing) {
      return res.status(404).json({ success: false, message: 'Listing not found.' });
    }

    res.status(200).json({ success: true, listing });

  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────
//  PUT /api/listings/:id
// ─────────────────────────────────────────────
/**
 * @desc    Update a listing (owner only)
 * @route   PUT /api/listings/:id
 * @access  Private (isAuth)
 * @body    Partial: { title?, description?, city?, images?, details? }
 *
 * Note: category cannot be changed after creation (would invalidate details).
 */
const updateListing = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid listing ID.' });
    }

    // ── Find the listing ──────────────────────────────────────────────────
    const listing = await Listing.findById(id);

    if (!listing) {
      return res.status(404).json({ success: false, message: 'Listing not found.' });
    }

    // ── Ownership check ───────────────────────────────────────────────────
    // Both admins and owners can update (admins for moderation purposes)
    const isOwner = listing.user.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You can only update your own listings.',
      });
    }

    // ── Prevent category change ───────────────────────────────────────────
    if (req.body.category && req.body.category !== listing.category) {
      return res.status(400).json({
        success: false,
        message: 'Category cannot be changed after creation. Delete and recreate the listing.',
      });
    }

    // ── Validate new details if provided ─────────────────────────────────
    if (req.body.details) {
      const detailErrors = Listing.validateDetails(listing.category, req.body.details);
      if (detailErrors.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Details validation failed.',
          errors:  detailErrors.map((e) => ({ field: e, message: e })),
        });
      }
    }

    // ── Whitelist updatable fields ────────────────────────────────────────
    const allowed  = ['title', 'description', 'city', 'images', 'details', 'isActive'];
    const updates  = {};
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields provided for update.',
      });
    }

    const updated = await Listing
      .findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true })
      .populate('user', 'name email');

    res.status(200).json({
      success:  true,
      message:  'Listing updated successfully.',
      listing:  updated,
    });

  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────
//  DELETE /api/listings/:id
// ─────────────────────────────────────────────
/**
 * @desc    Delete a listing
 * @route   DELETE /api/listings/:id
 * @access  Private (isAuth)
 *          – Providers: own listings only
 *          – Admin: any listing
 */
const deleteListing = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid listing ID.' });
    }

    const listing = await Listing.findById(id);

    if (!listing) {
      return res.status(404).json({ success: false, message: 'Listing not found.' });
    }

    // ── Authorization ─────────────────────────────────────────────────────
    const isOwner = listing.user.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own listings.',
      });
    }

    await listing.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Listing deleted successfully.',
      deleted: { id, title: listing.title },
    });

  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────
//  GET /api/listings/my-listings
// ─────────────────────────────────────────────
/**
 * @desc    Get all listings belonging to the authenticated provider
 * @route   GET /api/listings/my-listings
 * @access  Private (isAuth)
 */
const getMyListings = async (req, res, next) => {
  try {
    const { page = 1, limit = 12, category } = req.query;

    const filter = { user: req.user._id };
    if (category) filter.category = category;

    const pageNum  = Math.max(1, parseInt(page, 10)  || 1);
    const limitNum = Math.min(50, parseInt(limit, 10) || 12);
    const skip     = (pageNum - 1) * limitNum;

    const [listings, total] = await Promise.all([
      Listing.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
      Listing.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      total,
      page:       pageNum,
      totalPages: Math.ceil(total / limitNum),
      count:      listings.length,
      listings,
    });

  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────
//  GET /api/listings/admin/all   (Admin)
// ─────────────────────────────────────────────
/**
 * @desc    Admin: get ALL listings regardless of isActive status
 * @route   GET /api/listings/admin/all
 * @access  Private (isAuth + isAdmin)
 */
const getAllListingsAdmin = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, category, city, userId } = req.query;

    const filter = {};
    if (category) filter.category = category;
    if (city)     filter.city     = city;
    if (userId && mongoose.Types.ObjectId.isValid(userId)) filter.user = userId;

    const pageNum  = Math.max(1, parseInt(page, 10)  || 1);
    const limitNum = Math.min(100, parseInt(limit, 10) || 20);
    const skip     = (pageNum - 1) * limitNum;

    const [listings, total] = await Promise.all([
      Listing
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('user', 'name email role')
        .lean(),
      Listing.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      total,
      page:       pageNum,
      totalPages: Math.ceil(total / limitNum),
      count:      listings.length,
      listings,
    });

  } catch (err) {
    next(err);
  }
};

module.exports = {
  createListing,
  getListings,
  getListingById,
  updateListing,
  deleteListing,
  getMyListings,
  getAllListingsAdmin,
};
