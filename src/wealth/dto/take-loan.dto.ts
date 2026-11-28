/* eslint-disable @typescript-eslint/no-unsafe-call -- class-validator decorators */
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class TakeLoanDto {
  @IsString()
  @MinLength(1, { message: 'Lender is required' })
  @MaxLength(120)
  lender: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'Amount must be greater than 0' })
  amount: number;

  @IsDateString({}, { message: 'Date must be in YYYY-MM-DD format' })
  date: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;
}
