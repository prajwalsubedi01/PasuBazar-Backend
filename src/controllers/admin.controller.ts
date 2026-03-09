import { Response, NextFunction } from 'express';
import Listing, { ListingStatus } from '../models/Listing.model';
import User, { VerificationStatus } from '../models/User.model';
import { AuthRequest } from '../middlewares/auth.middleware';
import { AppError } from '../utils/appError';
import logger from '../utils/logger';

/**
 * Get all pending listings for approval
 * GET /api/v1/admin/listings/pending
 */
export const getPendingListings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { page = 1, limit = 20 } = req.query;

    const pageNum = Number(page);
    const limitNum = Math.min(Number(limit), 100);
    const skip = (pageNum - 1) * limitNum;

    const listings = await Listing.find({ status: ListingStatus.PENDING })
      .populate('seller', 'name email phone location businessName verificationStatus')
      .sort('-createdAt')
      .skip(skip)
      .limit(limitNum);

    const total = await Listing.countDocuments({ status: ListingStatus.PENDING });

    res.status(200).json({
      status: 'success',
      results: listings.length,
      data: {
        listings,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Approve listing
 * PUT /api/v1/admin/listings/:id/approve
 */
export const approveListing = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const listing = await Listing.findById(req.params.id);

    if (!listing) {
      throw new AppError('Listing not found', 404);
    }

    if (listing.status !== ListingStatus.PENDING) {
      throw new AppError('Only pending listings can be approved', 400);
    }

    listing.status = ListingStatus.APPROVED;
    await listing.save();

    logger.info(`Listing approved: ${listing._id} by admin: ${req.user?.email}`);

    res.status(200).json({
      status: 'success',
      message: 'Listing approved successfully',
      data: {
        listing
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Reject listing
 * PUT /api/v1/admin/listings/:id/reject
 */
export const rejectListing = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { reason } = req.body;

    if (!reason) {
      throw new AppError('Rejection reason is required', 400);
    }

    const listing = await Listing.findById(req.params.id);

    if (!listing) {
      throw new AppError('Listing not found', 404);
    }

    if (listing.status !== ListingStatus.PENDING) {
      throw new AppError('Only pending listings can be rejected', 400);
    }

    listing.status = ListingStatus.REJECTED;
    listing.rejectionReason = reason;
    await listing.save();

    logger.info(`Listing rejected: ${listing._id} by admin: ${req.user?.email}`);

    res.status(200).json({
      status: 'success',
      message: 'Listing rejected',
      data: {
        listing
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete any listing (admin power)
 * DELETE /api/v1/admin/listings/:id
 */
export const deleteListing = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const listing = await Listing.findByIdAndDelete(req.params.id);

    if (!listing) {
      throw new AppError('Listing not found', 404);
    }

    logger.info(`Listing deleted by admin: ${listing._id} by admin: ${req.user?.email}`);

    res.status(200).json({
      status: 'success',
      message: 'Listing deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Feature a listing
 * PUT /api/v1/admin/listings/:id/feature
 */
export const featureListing = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { days = 7 } = req.body;

    const listing = await Listing.findById(req.params.id);

    if (!listing) {
      throw new AppError('Listing not found', 404);
    }

    if (listing.status !== ListingStatus.APPROVED) {
      throw new AppError('Only approved listings can be featured', 400);
    }

    listing.isFeatured = true;
    listing.featuredUntil = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    await listing.save();

    logger.info(`Listing featured: ${listing._id} for ${days} days by admin: ${req.user?.email}`);

    res.status(200).json({
      status: 'success',
      message: `Listing featured for ${days} days`,
      data: {
        listing
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all users with filters
 * GET /api/v1/admin/users
 */
export const getAllUsers = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { role, verificationStatus, page = 1, limit = 20 } = req.query;

    const query: any = {};
    if (role) query.role = role;
    if (verificationStatus) query.verificationStatus = verificationStatus;

    const pageNum = Number(page);
    const limitNum = Math.min(Number(limit), 100);
    const skip = (pageNum - 1) * limitNum;

    const users = await User.find(query)
      .select('-password')
      .sort('-createdAt')
      .skip(skip)
      .limit(limitNum);

    const total = await User.countDocuments(query);

    res.status(200).json({
      status: 'success',
      results: users.length,
      data: {
        users,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get pending seller verifications
 * GET /api/v1/admin/sellers/pending
 */
export const getPendingSellers = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { page = 1, limit = 20 } = req.query;

    const pageNum = Number(page);
    const limitNum = Math.min(Number(limit), 100);
    const skip = (pageNum - 1) * limitNum;

    const sellers = await User.find({
      role: 'seller',
      verificationStatus: VerificationStatus.PENDING
    })
      .select('-password')
      .sort('-createdAt')
      .skip(skip)
      .limit(limitNum);

    const total = await User.countDocuments({
      role: 'seller',
      verificationStatus: VerificationStatus.PENDING
    });

    res.status(200).json({
      status: 'success',
      results: sellers.length,
      data: {
        sellers,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Verify seller
 * PUT /api/v1/admin/sellers/:id/verify
 */
export const verifySeller = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const seller = await User.findById(req.params.id);

    if (!seller) {
      throw new AppError('Seller not found', 404);
    }

    if (seller.role !== 'seller') {
      throw new AppError('User is not a seller', 400);
    }

    seller.verificationStatus = VerificationStatus.VERIFIED;
    await seller.save();

    logger.info(`Seller verified: ${seller._id} by admin: ${req.user?.email}`);

    res.status(200).json({
      status: 'success',
      message: 'Seller verified successfully',
      data: {
        seller
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Reject seller verification
 * PUT /api/v1/admin/sellers/:id/reject
 */
export const rejectSeller = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const seller = await User.findById(req.params.id);

    if (!seller) {
      throw new AppError('Seller not found', 404);
    }

    if (seller.role !== 'seller') {
      throw new AppError('User is not a seller', 400);
    }

    seller.verificationStatus = VerificationStatus.REJECTED;
    await seller.save();

    logger.info(`Seller rejected: ${seller._id} by admin: ${req.user?.email}`);

    res.status(200).json({
      status: 'success',
      message: 'Seller verification rejected',
      data: {
        seller
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Deactivate user account
 * PUT /api/v1/admin/users/:id/deactivate
 */
export const deactivateUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      throw new AppError('User not found', 404);
    }

    user.isActive = false;
    await user.save();

    logger.info(`User deactivated: ${user._id} by admin: ${req.user?.email}`);

    res.status(200).json({
      status: 'success',
      message: 'User account deactivated'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get dashboard statistics
 * GET /api/v1/admin/stats
 */
export const getDashboardStats = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const [
      totalUsers,
      totalListings,
      pendingListings,
      approvedListings,
      pendingSellers,
      verifiedSellers
    ] = await Promise.all([
      User.countDocuments(),
      Listing.countDocuments(),
      Listing.countDocuments({ status: ListingStatus.PENDING }),
      Listing.countDocuments({ status: ListingStatus.APPROVED }),
      User.countDocuments({ role: 'seller', verificationStatus: VerificationStatus.PENDING }),
      User.countDocuments({ role: 'seller', verificationStatus: VerificationStatus.VERIFIED })
    ]);

    res.status(200).json({
      status: 'success',
      data: {
        stats: {
          totalUsers,
          totalListings,
          pendingListings,
          approvedListings,
          pendingSellers,
          verifiedSellers
        }
      }
    });
  } catch (error) {
    next(error);
  }
};
