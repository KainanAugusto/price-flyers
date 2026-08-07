import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsNumberString,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const units = ['g', 'kg', 'ml', 'l', 'un'] as const;
const packageTypes = ['package', 'bulk', 'unknown'] as const;
const reviewStatuses = ['PENDING', 'CONFIRMED', 'REJECTED'] as const;

function emptyToUndefined({ value }: { value: unknown }): unknown {
  return value === '' || value === null ? undefined : value;
}

export class UploadFlyerDto {
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsNumberString()
  storeId?: string;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsDateString()
  validFrom?: string;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsDateString()
  validUntil?: string;
}

export class UpdateFlyerDto {
  @IsOptional()
  @IsNumberString()
  storeId?: string | null;

  @IsOptional()
  @IsDateString()
  validFrom?: string | null;

  @IsOptional()
  @IsDateString()
  validUntil?: string | null;
}

export class OfferInputDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  rawName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  rawText?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  rawBrand?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  rawVariant?: string | null;

  @Type(() => Number)
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  rawPackageQuantity?: number | null;

  @IsOptional()
  @IsIn(units)
  rawPackageUnit?: (typeof units)[number] | null;

  @IsIn(packageTypes)
  rawPackageType!: (typeof packageTypes)[number];

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(99999.99)
  price!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  priceBasisQuantity!: number;

  @IsIn(units)
  priceBasisUnit!: (typeof units)[number];

  @IsBoolean()
  requiresClub!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  conditionText?: string | null;

  @IsOptional()
  @IsNumberString()
  productId?: string | null;
}

export class ReviewOfferDto extends OfferInputDto {
  @IsIn(reviewStatuses)
  reviewStatus!: (typeof reviewStatuses)[number];
}
