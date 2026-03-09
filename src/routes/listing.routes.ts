import express from 'express';
import {
  createListing,
  getAllListings,
  getFeaturedListings,
  getListing,
  updateListing,
  deleteListing,
  getMyListings,
  incrementContactCount
} from '../controllers/listing.controller';
import { protect, verifiedSellersOnly, optionalAuth } from '../middlewares/auth.middleware';
import { uploadMedia } from '../utils/multer';
import { uploadLimiter } from '../middlewares/rateLimiter';

const router = express.Router();

// Public routes
router.get('/', optionalAuth, getAllListings);
router.get('/featured', getFeaturedListings);
router.get('/:id', optionalAuth, getListing);

// Protected routes
router.use(protect);

router.get('/user/my-listings', getMyListings);
router.post('/:id/contact', incrementContactCount);

// Seller-only routes (verified sellers)
router.post(
  '/',
  verifiedSellersOnly,
  uploadLimiter,
  uploadMedia.fields([
    { name: 'images', maxCount: 5 },
    { name: 'video', maxCount: 1 }
  ]),
  createListing
);

router.put('/:id', verifiedSellersOnly, updateListing);
router.delete('/:id', verifiedSellersOnly, deleteListing);

export default router;
