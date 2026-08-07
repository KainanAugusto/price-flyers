import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

function trimmed({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateStoreDto {
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name!: string;

  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  branch?: string;

  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  city?: string;
}

export class UpdateStoreDto {
  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name?: string;

  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  branch?: string | null;

  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @MaxLength(160)
  city?: string | null;
}
