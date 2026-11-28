import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import {
  assertCategoryAllowedForScope,
  getCategoryLabel,
  getExpenseCategoriesForScope,
  getIncomeCategoriesForScope,
  isIncomeCategory,
  LEGACY_INCOME_CATEGORY,
} from './constants/wealth-categories';
import {
  DEFAULT_WEALTH_SCOPE,
  type WealthScope,
} from './constants/wealth-scope';
import { CreateCategoryBudgetDto } from './dto/create-category-budget.dto';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { PayLoanDto } from './dto/pay-loan.dto';
import { TakeLoanDto } from './dto/take-loan.dto';
import { UpdateCategoryBudgetDto } from './dto/update-category-budget.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { WealthFilterDto } from './dto/wealth-filter.dto';
import { WealthCategoryBudget } from './entities/wealth-category-budget.entity';
import { WealthLoanPayment } from './entities/wealth-loan-payment.entity';
import { WealthLoan } from './entities/wealth-loan.entity';
import { WealthTransaction } from './entities/wealth-transaction.entity';

type ResolvedFilter =
  | { mode: 'month'; year: number; month: number }
  | { mode: 'year'; start_year: number; end_year: number };

type BudgetStatus = 'on_track' | 'near_limit' | 'over_budget';

@Injectable()
export class WealthService {
  constructor(
    @InjectRepository(WealthTransaction)
    private readonly transactionRepository: Repository<WealthTransaction>,
    @InjectRepository(WealthCategoryBudget)
    private readonly budgetRepository: Repository<WealthCategoryBudget>,
    @InjectRepository(WealthLoan)
    private readonly loanRepository: Repository<WealthLoan>,
    @InjectRepository(WealthLoanPayment)
    private readonly loanPaymentRepository: Repository<WealthLoanPayment>,
  ) {}

  async getDashboard(userId: string, filterDto: WealthFilterDto) {
    const filter = this.resolveFilter(filterDto);
    const scope = filterDto.scope ?? DEFAULT_WEALTH_SCOPE;
    return this.buildDashboard(userId, filter, scope);
  }

  async createTransaction(userId: string, dto: CreateTransactionDto) {
    const scope = dto.scope ?? DEFAULT_WEALTH_SCOPE;
    assertCategoryAllowedForScope(dto.category, scope);

    const signedAmount = isIncomeCategory(dto.category, scope)
      ? dto.amount
      : -Math.abs(dto.amount);

    const transaction = this.transactionRepository.create({
      user_id: userId,
      scope,
      description: dto.description.trim(),
      amount: signedAmount.toFixed(2),
      category: dto.category,
      date: dto.date,
      meta: dto.meta ?? null,
    });

    const saved = await this.transactionRepository.save(transaction);
    return this.serializeTransaction(saved);
  }

  async updateTransaction(
    userId: string,
    transactionId: string,
    dto: UpdateTransactionDto,
  ) {
    const transaction = await this.findOwnedTransaction(userId, transactionId);
    const scope = dto.scope ?? transaction.scope ?? DEFAULT_WEALTH_SCOPE;
    const category = dto.category ?? transaction.category;
    const amountValue =
      dto.amount ?? Math.abs(Number(transaction.amount));

    assertCategoryAllowedForScope(category, scope);

    if (dto.description !== undefined) {
      transaction.description = dto.description.trim();
    }
    if (dto.date !== undefined) {
      transaction.date = dto.date;
    }
    if (dto.category !== undefined) {
      transaction.category = dto.category;
    }
    if (dto.scope !== undefined) {
      transaction.scope = dto.scope;
    }
    if (dto.meta !== undefined) {
      transaction.meta = dto.meta;
    }
    if (
      dto.amount !== undefined ||
      dto.category !== undefined ||
      dto.scope !== undefined
    ) {
      const signedAmount = isIncomeCategory(category, scope)
        ? amountValue
        : -Math.abs(amountValue);
      transaction.amount = signedAmount.toFixed(2);
    }

    const saved = await this.transactionRepository.save(transaction);
    return this.serializeTransaction(saved);
  }

  async deleteTransaction(userId: string, transactionId: string) {
    const transaction = await this.findOwnedTransaction(userId, transactionId);
    await this.transactionRepository.remove(transaction);
    return { message: 'Transaction deleted' };
  }

  async createCategoryBudget(userId: string, dto: CreateCategoryBudgetDto) {
    const scope = dto.scope ?? DEFAULT_WEALTH_SCOPE;
    assertCategoryAllowedForScope(dto.category, scope, { expenseOnly: true });

    if (dto.period_type === 'month' && dto.month === undefined) {
      throw new BadRequestException({
        month: ['Month is required for monthly budgets.'],
      });
    }

    if (dto.period_type === 'year' && dto.month !== undefined) {
      throw new BadRequestException({
        month: ['Month must not be set for yearly budgets.'],
      });
    }

    const month = dto.period_type === 'month' ? dto.month! : null;
    await this.ensureBudgetIsUnique(
      userId,
      scope,
      dto.category,
      dto.period_type,
      dto.year,
      month,
    );

    const budget = this.budgetRepository.create({
      user_id: userId,
      scope,
      category: dto.category,
      amount: dto.amount.toFixed(2),
      period_type: dto.period_type,
      year: dto.year,
      month,
    });

    const saved = await this.budgetRepository.save(budget);
    return this.serializeBudget(saved);
  }

  async updateCategoryBudget(
    userId: string,
    budgetId: string,
    dto: UpdateCategoryBudgetDto,
  ) {
    const budget = await this.findOwnedBudget(userId, budgetId);
    budget.amount = dto.amount.toFixed(2);
    const saved = await this.budgetRepository.save(budget);
    return this.serializeBudget(saved);
  }

  async deleteCategoryBudget(userId: string, budgetId: string) {
    const budget = await this.findOwnedBudget(userId, budgetId);
    await this.budgetRepository.remove(budget);
    return { message: 'Budget deleted' };
  }

  private resolveFilter(filterDto: WealthFilterDto): ResolvedFilter {
    const now = new Date();
    const mode = filterDto.mode ?? 'month';

    if (mode === 'year') {
      const startYear = filterDto.start_year ?? now.getFullYear();
      const endYear = filterDto.end_year ?? startYear;

      if (endYear < startYear) {
        throw new BadRequestException({
          end_year: ['End year must be greater than or equal to start year.'],
        });
      }

      return { mode: 'year', start_year: startYear, end_year: endYear };
    }

    return {
      mode: 'month',
      year: filterDto.year ?? now.getFullYear(),
      month: filterDto.month ?? now.getMonth() + 1,
    };
  }

  private async buildDashboard(
    userId: string,
    filter: ResolvedFilter,
    scope: WealthScope,
  ) {
    const [transactions, netWorth, budgets, budgetTransactions] =
      await Promise.all([
        this.listFilteredTransactions(userId, filter, scope),
        this.getNetWorth(userId, scope),
        this.listBudgetsForFilter(userId, filter, scope),
        this.listTransactionsForBudgetSpending(userId, filter, scope),
      ]);

    const serializedTransactions = transactions.map((transaction) =>
      this.serializeTransaction(transaction),
    );

    const monthlyIncome = this.sumIncome(transactions, scope);
    const monthlyExpenses = this.sumExpenses(transactions);

    return {
      filter,
      scope,
      net_worth: netWorth,
      monthly_income: monthlyIncome,
      monthly_expenses: monthlyExpenses,
      net_savings: monthlyIncome - monthlyExpenses,
      waste_spending: this.sumWasteSpending(transactions),
      transactions: serializedTransactions,
      category_totals: this.getCategoryTotals(transactions, scope),
      income_category_totals: this.getIncomeCategoryTotals(transactions, scope),
      category_budgets: this.buildCategoryBudgets(
        budgets,
        budgetTransactions,
        scope,
      ),
    };
  }

  private async listBudgetsForFilter(
    userId: string,
    filter: ResolvedFilter,
    scope: WealthScope,
  ) {
    const query = this.budgetRepository
      .createQueryBuilder('budget')
      .where('budget.user_id = :userId', { userId })
      .andWhere('budget.scope = :scope', { scope });

    if (filter.mode === 'month') {
      query.andWhere(
        new Brackets((qb) => {
          qb.where(
            'budget.period_type = :monthType AND budget.year = :year AND budget.month = :month',
            {
              monthType: 'month',
              year: filter.year,
              month: filter.month,
            },
          ).orWhere(
            'budget.period_type = :yearType AND budget.year = :year',
            { yearType: 'year', year: filter.year },
          );
        }),
      );
      query
        .orderBy('budget.period_type', 'ASC')
        .addOrderBy('budget.category', 'ASC');
    } else {
      query
        .andWhere('budget.year BETWEEN :startYear AND :endYear', {
          startYear: filter.start_year,
          endYear: filter.end_year,
        })
        .orderBy('budget.year', 'ASC')
        .addOrderBy('budget.month', 'ASC', 'NULLS FIRST')
        .addOrderBy('budget.category', 'ASC');
    }

    return query.getMany();
  }

  private async listTransactionsForBudgetSpending(
    userId: string,
    filter: ResolvedFilter,
    scope: WealthScope,
  ) {
    const query = this.transactionRepository
      .createQueryBuilder('transaction')
      .where('transaction.user_id = :userId', { userId })
      .andWhere('transaction.scope = :scope', { scope })
      .andWhere('transaction.amount < 0');

    if (filter.mode === 'month') {
      query.andWhere('EXTRACT(YEAR FROM transaction.date) = :year', {
        year: filter.year,
      });
      query.andWhere('EXTRACT(MONTH FROM transaction.date) = :month', {
        month: filter.month,
      });
    } else {
      query.andWhere(
        'EXTRACT(YEAR FROM transaction.date) BETWEEN :startYear AND :endYear',
        {
          startYear: filter.start_year,
          endYear: filter.end_year,
        },
      );
    }

    return query.getMany();
  }

  private buildCategoryBudgets(
    budgets: WealthCategoryBudget[],
    transactions: WealthTransaction[],
    scope: WealthScope,
  ) {
    return budgets.map((budget) => {
      const limit = Number(budget.amount);
      const spent = this.getSpentForBudget(transactions, budget, scope);
      const remaining = limit - spent;
      const percentage = limit > 0 ? (spent / limit) * 100 : 0;

      return {
        id: budget.id,
        scope: budget.scope,
        category: budget.category,
        label: getCategoryLabel(budget.category, scope),
        period_type: budget.period_type,
        year: budget.year,
        month: budget.month ?? undefined,
        limit,
        spent,
        remaining,
        percentage,
        status: this.getBudgetStatus(percentage),
      };
    });
  }

  private getSpentForBudget(
    transactions: WealthTransaction[],
    budget: WealthCategoryBudget,
    scope: WealthScope,
  ) {
    const expenseCategories = getExpenseCategoriesForScope(scope);

    return transactions.reduce((total, transaction) => {
      const amount = Number(transaction.amount);
      if (amount >= 0 || isIncomeCategory(transaction.category, scope)) {
        return total;
      }

      const category = expenseCategories.some(
        (entry) => entry.value === transaction.category,
      )
        ? transaction.category
        : 'other';

      if (category !== budget.category) {
        return total;
      }

      const year = Number(transaction.date.slice(0, 4));
      const month = Number(transaction.date.slice(5, 7));

      if (budget.period_type === 'month') {
        if (year !== budget.year || month !== budget.month) {
          return total;
        }
      } else if (year !== budget.year) {
        return total;
      }

      return total + Math.abs(amount);
    }, 0);
  }

  private getBudgetStatus(percentage: number): BudgetStatus {
    if (percentage >= 100) {
      return 'over_budget';
    }

    if (percentage >= 80) {
      return 'near_limit';
    }

    return 'on_track';
  }

  private async ensureBudgetIsUnique(
    userId: string,
    scope: WealthScope,
    category: string,
    periodType: 'month' | 'year',
    year: number,
    month: number | null,
  ) {
    const query = this.budgetRepository
      .createQueryBuilder('budget')
      .where('budget.user_id = :userId', { userId })
      .andWhere('budget.scope = :scope', { scope })
      .andWhere('budget.category = :category', { category })
      .andWhere('budget.period_type = :periodType', { periodType })
      .andWhere('budget.year = :year', { year });

    if (month === null) {
      query.andWhere('budget.month IS NULL');
    } else {
      query.andWhere('budget.month = :month', { month });
    }

    const existing = await query.getOne();

    if (existing) {
      throw new ConflictException({
        detail: 'A budget already exists for this category and period.',
      });
    }
  }

  private async getNetWorth(userId: string, scope: WealthScope) {
    const transactions = await this.transactionRepository.find({
      where: { user_id: userId, scope },
    });

    return transactions.reduce(
      (total, transaction) => total + Number(transaction.amount),
      0,
    );
  }

  private async listFilteredTransactions(
    userId: string,
    filter: ResolvedFilter,
    scope: WealthScope,
  ) {
    const query = this.transactionRepository
      .createQueryBuilder('transaction')
      .where('transaction.user_id = :userId', { userId })
      .andWhere('transaction.scope = :scope', { scope })
      .orderBy('transaction.date', 'DESC')
      .addOrderBy('transaction.created_at', 'DESC');

    if (filter.mode === 'month') {
      query.andWhere('EXTRACT(YEAR FROM transaction.date) = :year', {
        year: filter.year,
      });
      query.andWhere('EXTRACT(MONTH FROM transaction.date) = :month', {
        month: filter.month,
      });
    } else {
      query.andWhere(
        'EXTRACT(YEAR FROM transaction.date) BETWEEN :startYear AND :endYear',
        {
          startYear: filter.start_year,
          endYear: filter.end_year,
        },
      );
    }

    return query.getMany();
  }

  private sumIncome(transactions: WealthTransaction[], scope: WealthScope) {
    return transactions.reduce((total, transaction) => {
      if (!isIncomeCategory(transaction.category, scope)) {
        return total;
      }

      return total + Math.abs(Number(transaction.amount));
    }, 0);
  }

  private sumExpenses(transactions: WealthTransaction[]) {
    return transactions.reduce((total, transaction) => {
      const amount = Number(transaction.amount);
      return amount < 0 ? total + Math.abs(amount) : total;
    }, 0);
  }

  private sumWasteSpending(transactions: WealthTransaction[]) {
    return transactions.reduce((total, transaction) => {
      const amount = Number(transaction.amount);
      if (amount >= 0 || transaction.category !== 'waste') {
        return total;
      }
      return total + Math.abs(amount);
    }, 0);
  }

  private getCategoryTotals(
    transactions: WealthTransaction[],
    scope: WealthScope,
  ) {
    const expenseCategories = getExpenseCategoriesForScope(scope);
    const totals = new Map<string, number>();

    expenseCategories.forEach((category) => {
      totals.set(category.value, 0);
    });

    transactions.forEach((transaction) => {
      const amount = Number(transaction.amount);
      if (amount >= 0 || isIncomeCategory(transaction.category, scope)) {
        return;
      }

      const key = expenseCategories.some(
        (category) => category.value === transaction.category,
      )
        ? transaction.category
        : 'other';

      totals.set(key, (totals.get(key) ?? 0) + Math.abs(amount));
    });

    return expenseCategories.map((category) => ({
      value: category.value,
      label: category.label,
      total: totals.get(category.value) ?? 0,
    }));
  }

  private getIncomeCategoryTotals(
    transactions: WealthTransaction[],
    scope: WealthScope,
  ) {
    const incomeCategories = getIncomeCategoriesForScope(scope);
    const fallback =
      scope === 'farm' ? 'crop_sales' : 'income_other';
    const totals = new Map<string, number>();

    incomeCategories.forEach((category) => {
      totals.set(category.value, 0);
    });

    transactions.forEach((transaction) => {
      const amount = Number(transaction.amount);
      if (amount <= 0 || !isIncomeCategory(transaction.category, scope)) {
        return;
      }

      const key =
        transaction.category === LEGACY_INCOME_CATEGORY
          ? 'income_other'
          : incomeCategories.some(
                (category) => category.value === transaction.category,
              )
            ? transaction.category
            : fallback;

      if (!totals.has(key)) {
        totals.set(key, 0);
      }
      totals.set(key, (totals.get(key) ?? 0) + Math.abs(amount));
    });

    return incomeCategories.map((category) => ({
      value: category.value,
      label: category.label,
      total: totals.get(category.value) ?? 0,
    }));
  }

  async listLoans(userId: string) {
    const loans = await this.loanRepository.find({
      where: { user_id: userId },
      order: { taken_date: 'DESC', created_at: 'DESC' },
    });
    const payments = loans.length
      ? await this.loanPaymentRepository.find({
          where: { user_id: userId },
          order: { paid_date: 'DESC', created_at: 'DESC' },
        })
      : [];
    const paymentsByLoan = new Map<string, WealthLoanPayment[]>();
    for (const payment of payments) {
      const list = paymentsByLoan.get(payment.loan_id) ?? [];
      list.push(payment);
      paymentsByLoan.set(payment.loan_id, list);
    }

    const serialized = loans.map((loan) =>
      this.serializeLoan(loan, paymentsByLoan.get(loan.id) ?? []),
    );
    const outstanding = serialized
      .filter((loan) => loan.status === 'open')
      .reduce((sum, loan) => sum + loan.remaining_amount, 0);
    const totalTaken = serialized.reduce(
      (sum, loan) => sum + loan.principal_amount,
      0,
    );
    const totalPaid = serialized.reduce((sum, loan) => sum + loan.paid_amount, 0);

    return {
      loans: serialized,
      summary: {
        outstanding: Number(outstanding.toFixed(2)),
        total_taken: Number(totalTaken.toFixed(2)),
        total_paid: Number(totalPaid.toFixed(2)),
        open_count: serialized.filter((loan) => loan.status === 'open').length,
      },
    };
  }

  async takeLoan(userId: string, dto: TakeLoanDto) {
    const amount = Number(dto.amount.toFixed(2));
    const loan = this.loanRepository.create({
      user_id: userId,
      lender: dto.lender.trim(),
      note: dto.note?.trim() ?? '',
      principal_amount: amount.toFixed(2),
      remaining_amount: amount.toFixed(2),
      taken_date: dto.date,
      status: 'open',
    });
    const saved = await this.loanRepository.save(loan);
    return this.serializeLoan(saved, []);
  }

  async payLoan(userId: string, loanId: string, dto: PayLoanDto) {
    return this.loanRepository.manager.transaction(async (manager) => {
      const loan = await manager.findOne(WealthLoan, {
        where: { id: loanId, user_id: userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!loan) {
        throw new NotFoundException({ detail: 'Loan not found.' });
      }
      if (loan.status === 'paid') {
        throw new BadRequestException({
          amount: ['This loan is already paid.'],
        });
      }

      const remaining = Number(loan.remaining_amount);
      const paymentAmount = Number(dto.amount.toFixed(2));
      if (paymentAmount > remaining + 0.001) {
        throw new BadRequestException({
          amount: [`Payment cannot exceed the remaining ${remaining.toFixed(2)}.`],
        });
      }

      const nextRemaining = Number((remaining - paymentAmount).toFixed(2));
      loan.remaining_amount = Math.max(nextRemaining, 0).toFixed(2);
      loan.status = Number(loan.remaining_amount) <= 0 ? 'paid' : 'open';
      await manager.save(loan);

      const payment = manager.create(WealthLoanPayment, {
        loan_id: loan.id,
        user_id: userId,
        amount: paymentAmount.toFixed(2),
        paid_date: dto.date,
        note: dto.note?.trim() ?? '',
      });
      await manager.save(payment);

      const payments = await manager.find(WealthLoanPayment, {
        where: { loan_id: loan.id, user_id: userId },
        order: { paid_date: 'DESC', created_at: 'DESC' },
      });
      return this.serializeLoan(loan, payments);
    });
  }

  private serializeLoan(loan: WealthLoan, payments: WealthLoanPayment[]) {
    const principal = Number(loan.principal_amount);
    const remaining = Number(loan.remaining_amount);
    return {
      id: loan.id,
      lender: loan.lender,
      note: loan.note,
      principal_amount: principal,
      remaining_amount: remaining,
      paid_amount: Number((principal - remaining).toFixed(2)),
      taken_date: loan.taken_date,
      status: loan.status,
      payments: payments.map((payment) => ({
        id: payment.id,
        amount: Number(payment.amount),
        date: payment.paid_date,
        note: payment.note,
      })),
    };
  }

  private async findOwnedTransaction(userId: string, transactionId: string) {
    const transaction = await this.transactionRepository.findOne({
      where: { id: transactionId, user_id: userId },
    });

    if (!transaction) {
      throw new NotFoundException({ detail: 'Transaction not found.' });
    }

    return transaction;
  }

  private async findOwnedBudget(userId: string, budgetId: string) {
    const budget = await this.budgetRepository.findOne({
      where: { id: budgetId, user_id: userId },
    });

    if (!budget) {
      throw new NotFoundException({ detail: 'Budget not found.' });
    }

    return budget;
  }

  private serializeTransaction(transaction: WealthTransaction) {
    return {
      id: transaction.id,
      scope: transaction.scope ?? DEFAULT_WEALTH_SCOPE,
      description: transaction.description,
      amount: Number(transaction.amount),
      category: transaction.category,
      date: transaction.date,
      meta: transaction.meta ?? null,
    };
  }

  private serializeBudget(budget: WealthCategoryBudget) {
    const scope = budget.scope ?? DEFAULT_WEALTH_SCOPE;
    return {
      id: budget.id,
      scope,
      category: budget.category,
      label: getCategoryLabel(budget.category, scope),
      period_type: budget.period_type,
      year: budget.year,
      month: budget.month ?? undefined,
      limit: Number(budget.amount),
    };
  }
}
