import mongoose, { Document, Schema, Model } from 'mongoose';

export enum AnimalType {
  COW = 'cow',
  BUFFALO = 'buffalo',
  GOAT = 'goat',
  SHEEP = 'sheep',
  PIG = 'pig',
  CHICKEN = 'chicken',
  OTHER = 'other'
}

export enum ListingStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  SOLD = 'sold',
  EXPIRED = 'expired'
}

export interface IListing extends Document {
  seller: mongoose.Types.ObjectId;
  title: string;
  description: string;
  animalType: AnimalType;
  breed: string;
  age: {
    years: number;
    months: number;
  };
  gender: 'male' | 'female';
  color: string;
  weight?: number; // in kg
  dailyMilkProduction?: number; // in liters (for milk-producing animals)
  price: number;
  negotiable: boolean;
  location: {
    district: string;
    municipality: string;
    ward?: number;
  };
  images: string[];
  video?: string;
  healthStatus: {
    vaccinated: boolean;
    dewormed: boolean;
    healthCertificate?: string;
  };
  status: ListingStatus;
  isFeatured: boolean;
  featuredUntil?: Date;
  rejectionReason?: string;
  views: number;
  contactCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const listingSchema = new Schema<IListing>({
  seller: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true,
    minlength: [10, 'Title must be at least 10 characters'],
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    minlength: [20, 'Description must be at least 20 characters'],
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },
  animalType: {
    type: String,
    enum: Object.values(AnimalType),
    required: [true, 'Animal type is required']
  },
  breed: {
    type: String,
    required: [true, 'Breed is required'],
    trim: true,
    maxlength: [100, 'Breed name cannot exceed 100 characters']
  },
  age: {
    years: {
      type: Number,
      required: true,
      min: [0, 'Age cannot be negative'],
      max: [30, 'Age seems unrealistic']
    },
    months: {
      type: Number,
      required: true,
      min: [0, 'Months cannot be negative'],
      max: [11, 'Months must be 0-11']
    }
  },
  gender: {
    type: String,
    enum: ['male', 'female'],
    required: [true, 'Gender is required']
  },
  color: {
    type: String,
    required: [true, 'Color is required'],
    trim: true,
    maxlength: [50, 'Color description cannot exceed 50 characters']
  },
  weight: {
    type: Number,
    min: [1, 'Weight must be at least 1 kg'],
    max: [2000, 'Weight seems unrealistic']
  },
  dailyMilkProduction: {
    type: Number,
    min: [0, 'Daily milk production cannot be negative'],
    max: [100, 'Daily milk production seems unrealistic']
  },
  price: {
    type: Number,
    required: [true, 'Price is required'],
    min: [100, 'Price must be at least NPR 100'],
    max: [10000000, 'Price seems unrealistic']
  },
  negotiable: {
    type: Boolean,
    default: true
  },
  location: {
    district: {
      type: String,
      required: [true, 'District is required']
    },
    municipality: {
      type: String,
      required: [true, 'Municipality is required']
    },
    ward: {
      type: Number,
      min: 1,
      max: 33
    }
  },
  images: {
    type: [String],
    validate: {
      validator: function(v: string[]) {
        return v.length >= 1 && v.length <= 5;
      },
      message: 'You must upload between 1 and 5 images'
    },
    required: [true, 'At least one image is required']
  },
  video: {
    type: String
  },
  healthStatus: {
    vaccinated: {
      type: Boolean,
      default: false
    },
    dewormed: {
      type: Boolean,
      default: false
    },
    healthCertificate: {
      type: String
    }
  },
  status: {
    type: String,
    enum: Object.values(ListingStatus),
    default: ListingStatus.PENDING
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  featuredUntil: {
    type: Date
  },
  rejectionReason: {
    type: String,
    maxlength: [500, 'Rejection reason cannot exceed 500 characters']
  },
  views: {
    type: Number,
    default: 0
  },
  contactCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Indexes for efficient querying and search
listingSchema.index({ seller: 1, status: 1 });
listingSchema.index({ animalType: 1, status: 1 });
listingSchema.index({ status: 1, createdAt: -1 });
listingSchema.index({ 'location.district': 1, status: 1 });
listingSchema.index({ price: 1, status: 1 });
listingSchema.index({ isFeatured: 1, status: 1, createdAt: -1 });
listingSchema.index({ title: 'text', description: 'text' }); // Text search index

// Virtual for age in months (total)
listingSchema.virtual('totalAgeInMonths').get(function() {
  return (this.age.years * 12) + this.age.months;
});

// Automatically expire featured listings
listingSchema.pre('save', function(next) {
  if (this.isFeatured && this.featuredUntil && this.featuredUntil < new Date()) {
    this.isFeatured = false;
  }
  next();
});

const Listing: Model<IListing> = mongoose.model<IListing>('Listing', listingSchema);

export default Listing;
