import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type WealthLoanStatus = 'open' | 'paid';

@Entity('wealth_loans')
@Index(['user_id', 'taken_date'])
export class WealthLoan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @Column({ type: 'varchar', length: 120 })
  lender: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  note: string;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  principal_amount: string;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  remaining_amount: string;

  @Column({ type: 'date' })
  taken_date: string;

  @Column({ type: 'varchar', length: 16, default: 'open' })
  status: WealthLoanStatus;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
