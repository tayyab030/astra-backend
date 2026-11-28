import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WealthCategoryBudget } from './entities/wealth-category-budget.entity';
import { WealthLoanPayment } from './entities/wealth-loan-payment.entity';
import { WealthLoan } from './entities/wealth-loan.entity';
import { WealthTransaction } from './entities/wealth-transaction.entity';
import { WealthController } from './wealth.controller';
import { WealthService } from './wealth.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WealthTransaction,
      WealthCategoryBudget,
      WealthLoan,
      WealthLoanPayment,
    ]),
  ],
  controllers: [WealthController],
  providers: [WealthService],
  exports: [WealthService],
})
export class WealthModule {}
