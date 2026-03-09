import express from 'express';
import {
  getPendingListings,
  approveListing,
  rejectListing,
  deleteListing,
  featureListing,
  getAllUsers,
  getPendingSellers,
  verifySeller,
  rejectSeller,
  deactivateUser,
  getDashboardStats
} from '../controllers/admin.controller';
import { protect, restrictTo } from '../middlewares/auth.middleware';
import { UserRole } from '../models/User.model';

const router = express.Router();

// All admin routes require authentication and admin role
router.use(protect);
router.use(restrictTo(UserRole.ADMIN));

// Dashboard stats
router.get('/stats', getDashboardStats);

// Listing management
router.get('/listings/pending', getPendingListings);
router.put('/listings/:id/approve', approveListing);
router.put('/listings/:id/reject', rejectListing);
router.delete('/listings/:id', deleteListing);
router.put('/listings/:id/feature', featureListing);

// User management
router.get('/users', getAllUsers);
router.put('/users/:id/deactivate', deactivateUser);

// Seller verification
router.get('/sellers/pending', getPendingSellers);
router.put('/sellers/:id/verify', verifySeller);
router.put('/sellers/:id/reject', rejectSeller);

export default router;
