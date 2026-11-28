import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('farm_health_records')
@Index(['user_id'])
@Index(['user_id', 'date'])
@Index(['user_id', 'next_due'])
@Index(['user_id', 'animal_id'])
@Index(['user_id', 'group_id'])
export class FarmHealthRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  /** vaccination | treatment | deworming */
  @Column({ type: 'varchar', length: 32 })
  kind: string;

  @Column({ type: 'varchar', length: 255 })
  product_name: string;

  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'date', nullable: true })
  next_due: string | null;

  @Column({ type: 'int', nullable: true })
  withdrawal_days: number | null;

  @Column({ type: 'date', nullable: true })
  withdrawal_until: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  dose: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  route: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  batch_number: string | null;

  /** completed | scheduled */
  @Column({ type: 'varchar', length: 32, default: 'completed' })
  status: string;

  @Column({ type: 'uuid', nullable: true })
  animal_id: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  animal_tag: string | null;

  @Column({ type: 'uuid', nullable: true })
  group_id: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  group_name: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
