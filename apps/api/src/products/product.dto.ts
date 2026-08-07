import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

const units = ['g', 'kg', 'ml', 'l', 'un'] as const;
const packageTypes = ['package', 'bulk', 'unknown'] as const;

function trimmed({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateProductDto {
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  name!: string;

  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  brand?: string | null;

  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  variant?: string | null;

  @Type(() => Number)
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  packageQuantity?: number | null;

  @IsOptional()
  @IsIn(units)
  packageUnit?: (typeof units)[number] | null;

  @IsIn(packageTypes)
  packageType!: (typeof packageTypes)[number];
}

export class UpdateProductDto {
  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(240)
  name?: string;

  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  brand?: string | null;

  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  variant?: string | null;

  @Type(() => Number)
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  packageQuantity?: number | null;

  @IsOptional()
  @IsIn(units)
  packageUnit?: (typeof units)[number] | null;

  @IsOptional()
  @IsIn(packageTypes)
  packageType?: (typeof packageTypes)[number];
}
