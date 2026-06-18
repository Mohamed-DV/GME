/**
 * ─────────────────────────────────────────────
 *  GME Backend │ src/routes/listRoutes.js
 *  Listings CRUD routes for GME automotive platform
 * ─────────────────────────────────────────────
 *
 *  PUBLIC   – GET  /api/listings          → browse all listings (with filters)
 *  PUBLIC   – GET  /api/listings/:id      → single listing detail
 *
 *  PRIVATE  – POST /api/listings          → provider creates a listing
 *  PRIVATE  – GET  /api/listings/my-listings → provider sees own listings
 *  PRIVATE  – PUT  /api/listings/:id      → provider updates own listing
 *  ADMIN    – DELETE /api/listings/:id   → admin deletes any listing
 *
 *  ADMIN    – GET  /api/listings/admin/all → all listings (incl. inactive)
 */

const express = require('express');
const router  = express.Router();

const {
  createListing,
  getListings,
  getListingById,
  updateListing,
  deleteListing,
  getMyListings,
  getAllListingsAdmin,
} = require('../controllers/listController');

const { isAuth, isAdmin } = require('../middleware/authMiddleware');

// ── Static routes (must come BEFORE /:id to avoid param conflict) ─────────

/**
 * @route   GET /api/listings/my-listings
 * @desc    Provider: fetch own listings
 * @access  Private
 * @query   page, limit, category
 */
router.get('/my-listings', isAuth, getMyListings);

/**
 * @route   GET /api/listings/admin/all
 * @desc    Admin: fetch all listings (all statuses, all users)
 * @access  Private – Admin only
 * @query   page, limit, category, city, userId
 */
router.get('/admin/all', isAuth, isAdmin, getAllListingsAdmin);

// ── Public routes ─────────────────────────────────────────────────────────

/**
 * @route   GET /api/listings
 * @desc    Public: browse active listings
 * @access  Public
 * @query   category, city, page, limit, sort
 *
 * Examples:
 *   GET /api/listings
 *   GET /api/listings?category=voiture&city=Casablanca
 *   GET /api/listings?category=piece&page=2&limit=8
 *   GET /api/listings?sort=price_asc
 */
router.get('/', getListings);

/**
 * @route   POST /api/listings
 * @desc    Provider: create a new listing
 * @access  Private
 * @body    {
 *   title: string,
 *   description: string,
 *   city: string (Moroccan city),
 *   images?: string[],
 *   category: 'voiture'|'piece'|'mecanique'|'consultation',
 *   details: {
 *     // voiture:      brand, model, year, mileage, fuelType, price
 *     // piece:        partCategory, compatibility, condition, price
 *     // mecanique/consultation: garageLocation, specialization,
 *     //                         pricePerConsultation, contactPhone
 *   }
 * }
 */
router.post('/', isAuth, createListing);

/**
 * @route   GET /api/listings/:id
 * @desc    Public: get listing details (increments view count)
 * @access  Public
 */
router.get('/:id', getListingById);

/**
 * @route   PUT /api/listings/:id
 * @desc    Provider: update own listing
 * @access  Private
 * @body    Partial: { title?, description?, city?, images?, details?, isActive? }
 * Note: category cannot be changed
 */
router.put('/:id', isAuth, updateListing);

/**
 * @route   DELETE /api/listings/:id
 * @desc    Admin: delete any listing (providers cannot delete)
 * @access  Private – Admin only
 */
router.delete('/:id', isAuth, isAdmin, deleteListing);

module.exports = router;
