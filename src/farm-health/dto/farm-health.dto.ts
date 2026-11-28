import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  FARM_HEALTH_KINDS,
  FARM_HEALTH_ROUTES,
  FARM_HEALTH_STATUSES,
} from '../constants/farm-health-constants';

function toOptionalNumber({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : value;
}

export class CreateFarmHealthDto {
  @IsString()
  @IsIn([...FARM_HEALTH_KINDS])
  kind: string;

  @IsString()
  @MaxLength(255)
  product_name: string;

  @IsDateString()
  date: string;

  @IsOptional()
  @IsDateString()
  next_due?: string | null;

  @IsOptional()
  @Transform(toOptionalNumber)
  @IsInt()
  @Min(0)
  @Max(3650)
  withdrawal_days?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  dose?: string | null;

  @IsOptional()
  @IsString()
  @IsIn([...FARM_HEALTH_ROUTES])
  route?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  batch_number?: string | null;

  @IsOptional()
  @IsString()
  @IsIn([...FARM_HEALTH_STATUSES])
  status?: string;

  @IsOptional()
  @IsUUID()
  animal_id?: string | null;

  @IsOptional()
  @IsUUID()
  group_id?: string | null;

  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class UpdateFarmHealthDto {
  @IsOptional()
  @IsString()
  @IsIn([...FARM_HEALTH_KINDS])
  kind?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  product_name?: string;

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsDateString()
  next_due?: string | null;

  @IsOptional()
  @Transform(toOptionalNumber)
  @IsInt()
  @Min(0)
  @Max(3650)
  withdrawal_days?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  dose?: string | null;

  @IsOptional()
  @IsString()
  @IsIn([...FARM_HEALTH_ROUTES])
  route?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  batch_number?: string | null;

  @IsOptional()
  @IsString()
  @IsIn([...FARM_HEALTH_STATUSES])
  status?: string;

  @IsOptional()
  @IsUUID()
  animal_id?: string | null;

  @IsOptional()
  @IsUUID()
  group_id?: string | null;

  @IsOptional()
  @IsString()
  notes?: string | null;
}
