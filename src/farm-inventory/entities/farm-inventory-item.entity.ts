import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('farm_inventory_items')
@Index(['user_id'])
@Index(['user_id', 'category'])
export class FarmInventoryItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  /** feed | medicine | supplies */
  @Column({ type: 'varchar', length: 32 })
  category: string;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
  quantity: string;

  @Column({ type: 'varchar', length: 32, default: 'unit' })
  unit: string;

  @Column({ type: 'decimal', precision: 14, scale: 2, nullable: true })
  low_stock_threshold: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
