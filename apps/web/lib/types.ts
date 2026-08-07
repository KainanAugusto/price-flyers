export type Store = {
  id: string;
  name: string;
  branch: string | null;
  city: string | null;
};

export type Product = {
  id: string;
  name: string;
  brand: string | null;
  variant: string | null;
  packageQuantity: string | null;
  packageUnit: 'g' | 'ml' | 'un' | null;
  packageType: 'package' | 'bulk' | 'unknown';
  canonicalKey: string;
};

export type Offer = {
  id: string;
  flyerId: string;
  productId: string | null;
  entrySource: 'AI' | 'MANUAL';
  rawName: string;
  rawText: string | null;
  rawBrand: string | null;
  rawVariant: string | null;
  rawPackageQuantity: string | null;
  rawPackageUnit: 'g' | 'kg' | 'ml' | 'l' | 'un' | null;
  rawPackageType: 'package' | 'bulk' | 'unknown';
  price: string;
  priceBasisQuantity: string;
  priceBasisUnit: 'g' | 'kg' | 'ml' | 'l' | 'un';
  comparisonPrice: string | null;
  comparisonUnit: 'kg' | 'l' | 'un' | null;
  requiresClub: boolean;
  conditionText: string | null;
  extractionConfidence: string | null;
  reviewStatus: 'PENDING' | 'CONFIRMED' | 'REJECTED';
  sourceMediaId: string | null;
  sourcePageNumber: number | null;
  bbox: { x: number; y: number; width: number; height: number } | null;
  warnings: string[] | null;
  updatedAt: string;
};

export type FlyerSummary = {
  id: string;
  originalFilename: string;
  mimeType: string;
  validFrom: string | null;
  validUntil: string | null;
  status: 'DRAFT' | 'PROCESSING' | 'REVIEW' | 'CONFIRMED' | 'FAILED';
  storeName: string | null;
  storeBranch: string | null;
  offerCount: number;
  createdAt: string;
  errorMessage: string | null;
};

export type MediaItem = {
  mediaId: string;
  pageNumber: number;
  kind: 'page' | 'crop';
  width: number;
  height: number;
  pageRegion: { x: number; y: number; width: number; height: number };
  url: string;
};

export type FlyerDetail = FlyerSummary & {
  storeId: string | null;
  extractedStoreName: string | null;
  extractionAttemptCount: number;
  providerRequestCount: number;
  extractionWarnings: string[] | null;
  store: Store | null;
  offers: Offer[];
  originalUrl: string;
  media: MediaItem[];
};

export type DashboardData = {
  stats: {
    flyers: Record<string, number>;
    products: number;
    stores: number;
    currentOffers: number;
  };
  currentOffers: Array<{
    offerId: string;
    price: string;
    priceBasisQuantity: string;
    priceBasisUnit: 'g' | 'kg' | 'ml' | 'l' | 'un';
    comparisonPrice: string | null;
    comparisonUnit: 'kg' | 'l' | 'un' | null;
    productId: string;
    productName: string;
    productBrand: string | null;
    productVariant: string | null;
    packageQuantity: string | null;
    packageUnit: string | null;
    storeName: string;
    storeBranch: string | null;
    storeCity: string | null;
    flyerId: string;
    validUntil: string;
  }>;
};
