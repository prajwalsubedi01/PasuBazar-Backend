import { Request, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import User, { IUser, UserRole } from '../models/User.model';
import { AppError } from '../utils/appError';

// Extend Express Request to include user
export interface AuthRequest extends Request {
  user?: IUser;
}

// Verify JWT token and attach user to request
export const protect = async (
  req: AuthRequest,
  next: NextFunction
): Promise<void> => {
  try {
    let token: string | undefined;

    // Check for token in Authorization header
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      throw new AppError('Not authorized to access this route', 401);
    }

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as { id: string };

      // Get user from token
      const user = await User.findById(decoded.id).select('+password');

      if (!user) {
        throw new AppError('User no longer exists', 401);
      }

      if (!user.isActive) {
        throw new AppError('Your account has been deactivated', 401);
      }

      // Attach user to request
      req.user = user;
      next();
    } catch (error) {
      throw new AppError('Invalid or expired token', 401);
    }
  } catch (error) {
    next(error);
  }
};

// Restrict access to specific roles
export const restrictTo = (...roles: UserRole[]) => {
  return (req: AuthRequest, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw new AppError('User not authenticated', 401);
      }

      if (!roles.includes(req.user.role)) {
        throw new AppError(
          'You do not have permission to perform this action',
          403
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

// Verify seller is verified before allowing certain actions
export const verifiedSellersOnly = (
  req: AuthRequest,
  next: NextFunction
): void => {
  try {
    if (!req.user) {
      throw new AppError('User not authenticated', 401);
    }

    if (req.user.role !== UserRole.SELLER) {
      throw new AppError('This action is only available to sellers', 403);
    }

    if (req.user.verificationStatus !== 'verified') {
      throw new AppError(
        'Your seller account must be verified to perform this action',
        403
      );
    }

    next();
  } catch (error) {
    next(error);
  }
};

// Optional authentication (attaches user if token exists, but doesn't require it)
export const optionalAuth = async (
  req: AuthRequest,
  next: NextFunction
): Promise<void> => {
  try {
    let token: string | undefined;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as { id: string };
        const user = await User.findById(decoded.id);
        
        if (user && user.isActive) {
          req.user = user;
        }
      } catch (error) {
        // Invalid token, continue without user
      }
    }

    next();
  } catch (error) {
    next(error);
  }
};
