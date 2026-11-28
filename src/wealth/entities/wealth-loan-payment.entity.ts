import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('wealth_loan_payments')
@Index(['loan_id', 'paid_date'])
export class WealthLoanPayment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  loan_id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  amount: string;

  @Column({ type: 'date' })
  paid_date: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  note: string;

  @CreateDateColumn()
  created_at: Date;
}
