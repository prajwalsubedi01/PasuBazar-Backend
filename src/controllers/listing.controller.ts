import { Response, NextFunction } from 'express';
import Listing, { ListingStatus } from '../models/Listing.model';
import User from '../models/User.model';
import { AuthRequest } from '../middlewares/auth.middleware';
import { AppError } from '../utils/appError';
import { uploadImage, uploadVideo, deleteFile, extractPublicId } from '../utils/cloudinary';
import logger from '../utils/logger';

/**
 * Create new listing
 * POST /api/v1/listings
 */
export const createListing = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const files = req.files as { [fieldname: string]: Express.Multer.File[] };
    
    if (!files || !files.images || files.images.length === 0) {
      throw new AppError('At least one image is required', 400);
    }

    // Upload images to Cloudinary
    const imageUrls: string[] = [];
    for (const file of files.images) {
      const result = await uploadImage(file.buffer, 'pasubazar/listings');
      imageUrls.push(result.url);
    }

    // Upload video if provided
    let videoUrl: string | undefined;
    if (files.video && files.video.length > 0) {
      const result = await uploadVideo(files.video[0].buffer, 'pasubazar/videos');
      videoUrl = result.url;
    }

    // Create listing
    const listing = await Listing.create({
      ...req.body,
      seller: req.user?._id,
      images: imageUrls,
      video: videoUrl,
      status: ListingStatus.PENDING
    });

    // Update user's total listings count
    await User.findByIdAndUpdate(req.user?._id, {
      $inc: { totalListings: 1 }
    });

    logger.info(`New listing created: ${listing._id} by user: ${req.user?.email}`);

    res.status(201).json({
      status: 'success',
      message: 'Listing created successfully and is pending approval',
      data: {
        listing
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all listings with filtering, sorting, and pagination
 * GET /api/v1/listings
 */
export const getAllListings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      animalType,
      minPrice,
      maxPrice,
      minMilk,
      maxMilk,
      district,
      municipality,
      gender,
      breed,
      search,
      page = 1,
      limit = 20,
      sort = '-createdAt'
    } = req.query;

    // Build query
    const query: any = { status: ListingStatus.APPROVED };

    if (animalType) query.animalType = animalType;
    if (gender) query.gender = gender;
    if (breed) query.breed = new RegExp(breed as string, 'i');
    if (district) query['location.district'] = district;
    if (municipality) query['location.municipality'] = municipality;

    // Price range filter
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }

    // Daily milk production filter
    if (minMilk || maxMilk) {
      query.dailyMilkProduction = {};
      if (minMilk) query.dailyMilkProduction.$gte = Number(minMilk);
      if (maxMilk) query.dailyMilkProduction.$lte = Number(maxMilk);
    }

    // Text search
    if (search) {
      query.$text = { $search: search as string };
    }

    // Pagination
    const pageNum = Number(page);
    const limitNum = Math.min(Number(limit), 100);
    const skip = (pageNum - 1) * limitNum;

    // Execute query
    const listings = await Listing.find(query)
      .populate('seller', 'name phone location businessName verificationStatus rating')
      .sort(sort as string)
      .skip(skip)
      .limit(limitNum)
      .lean();

    const total = await Listing.countDocuments(query);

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
 * Get featured listings
 * GET /api/v1/listings/featured
 */
export const getFeaturedListings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { limit = 10 } = req.query;

    const listings = await Listing.find({
      status: ListingStatus.APPROVED,
      isFeatured: true,
      featuredUntil: { $gt: new Date() }
    })
      .populate('seller', 'name phone location businessName verificationStatus rating')
      .sort('-createdAt')
      .limit(Number(limit))
      .lean();

    res.status(200).json({
      status: 'success',
      results: listings.length,
      data: {
        listings
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get single listing by ID
 * GET /api/v1/listings/:id
 */
export const getListing = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const listing = await Listing.findById(req.params.id)
      .populate('seller', 'name phone location businessName verificationStatus rating reviewCount createdAt');

    if (!listing) {
      throw new AppError('Listing not found', 404);
    }

    // Increment view count
    listing.views += 1;
    await listing.save({ validateBeforeSave: false });

    res.status(200).json({
      status: 'success',
      data: {
        listing
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update listing
 * PUT /api/v1/listings/:id
 */
export const updateListing = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const listing = await Listing.findById(req.params.id);

    if (!listing) {
      throw new AppError('Listing not found', 404);
    }

    // Check ownership
    if (listing.seller.toString() !== req.user?._id.toString()) {
      throw new AppError('You are not authorized to update this listing', 403);
    }

    // Update listing (images and video updates would require separate handling)
    const updatedListing = await Listing.findByIdAndUpdate(
      req.params.id,
      {
        ...req.body,
        status: ListingStatus.PENDING // Reset to pending after update
      },
      { new: true, runValidators: true }
    );

    logger.info(`Listing updated: ${listing._id} by user: ${req.user?.email}`);

    res.status(200).json({
      status: 'success',
      message: 'Listing updated successfully and is pending re-approval',
      data: {
        listing: updatedListing
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete listing
 * DELETE /api/v1/listings/:id
 */
export const deleteListing = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const listing = await Listing.findById(req.params.id);

    if (!listing) {
      throw new AppError('Listing not found', 404);
    }

    // Check ownership
    if (listing.seller.toString() !== req.user?._id.toString()) {
      throw new AppError('You are not authorized to delete this listing', 403);
    }

    // Delete images from Cloudinary
    for (const imageUrl of listing.images) {
      const publicId = extractPublicId(imageUrl);
      await deleteFile(publicId, 'image');
    }

    // Delete video if exists
    if (listing.video) {
      const publicId = extractPublicId(listing.video);
      await deleteFile(publicId, 'video');
    }

    await Listing.findByIdAndDelete(req.params.id);

    // Update user's total listings count
    await User.findByIdAndUpdate(req.user?._id, {
      $inc: { totalListings: -1 }
    });

    logger.info(`Listing deleted: ${listing._id} by user: ${req.user?.email}`);

    res.status(200).json({
      status: 'success',
      message: 'Listing deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get user's own listings
 * GET /api/v1/listings/my-listings
 */
export const getMyListings = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { page = 1, limit = 20, status } = req.query;

    const query: any = { seller: req.user?._id };
    if (status) query.status = status;

    const pageNum = Number(page);
    const limitNum = Math.min(Number(limit), 100);
    const skip = (pageNum - 1) * limitNum;

    const listings = await Listing.find(query)
      .sort('-createdAt')
      .skip(skip)
      .limit(limitNum)
      .lean();

    const total = await Listing.countDocuments(query);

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
 * Increment contact count when user expresses interest
 * POST /api/v1/listings/:id/contact
 */
export const incrementContactCount = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const listing = await Listing.findById(req.params.id);

    if (!listing) {
      throw new AppError('Listing not found', 404);
    }

    listing.contactCount += 1;
    await listing.save({ validateBeforeSave: false });

    res.status(200).json({
      status: 'success',
      message: 'Contact information revealed'
    });
  } catch (error) {
    next(error);
  }
};
