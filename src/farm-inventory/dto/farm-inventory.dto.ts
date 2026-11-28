import { Transform } from 'class-transformer';
import {
  IsNumber,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { FARM_INVENTORY_CATEGORIES } from '../constants/farm-inventory-constants';

function toOptionalNumber({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : value;
}

function toRequiredNumber({ value }: { value: unknown }) {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim() !== '') return Number(value);
  return value;
}

export class CreateFarmInventoryDto {
  @IsString()
  @MaxLength(255)
  name: string;

  @IsString()
  @IsIn([...FARM_INVENTORY_CATEGORIES])
  category: string;

  @Transform(toRequiredNumber)
  @IsNumber()
  @Min(0)
  quantity: number;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  unit?: string | null;

  @IsOptional()
  @Transform(toOptionalNumber)
  @IsNumber()
  @Min(0)
  low_stock_threshold?: number | null;

  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class UpdateFarmInventoryDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  @IsIn([...FARM_INVENTORY_CATEGORIES])
  category?: string;

  @IsOptional()
  @Transform(toRequiredNumber)
  @IsNumber()
  @Min(0)
  quantity?: number;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  unit?: string | null;

  @IsOptional()
  @Transform(toOptionalNumber)
  @IsNumber()
  @Min(0)
  low_stock_threshold?: number | null;

  @IsOptional()
  @IsString()
  notes?: string | null;
}
