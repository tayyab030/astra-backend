import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CreateFarmInventoryDto,
  UpdateFarmInventoryDto,
} from './dto/farm-inventory.dto';
import { FarmInventoryItem } from './entities/farm-inventory-item.entity';

function blankToNull(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

@Injectable()
export class FarmInventoryService {
  constructor(
    @InjectRepository(FarmInventoryItem)
    private readonly inventoryRepository: Repository<FarmInventoryItem>,
  ) {}

  async list(userId: string) {
    const rows = await this.inventoryRepository.find({
      where: { user_id: userId },
      order: { name: 'ASC' },
    });
    return rows.map((row) => this.serialize(row));
  }

  async getOne(userId: string, id: string) {
    const row = await this.findOwned(userId, id);
    return this.serialize(row);
  }

  async create(userId: string, dto: CreateFarmInventoryDto) {
    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException({ name: ['Name is required.'] });
    }
    const row = this.inventoryRepository.create({
      user_id: userId,
      name,
      category: dto.category,
      quantity: Number(dto.quantity).toFixed(2),
      unit: dto.unit?.trim() || 'unit',
      low_stock_threshold:
        dto.low_stock_threshold === undefined || dto.low_stock_threshold === null
          ? null
          : Number(dto.low_stock_threshold).toFixed(2),
      notes: blankToNull(dto.notes),
    });
    const saved = await this.inventoryRepository.save(row);
    return this.serialize(saved);
  }

  async update(userId: string, id: string, dto: UpdateFarmInventoryDto) {
    const row = await this.findOwned(userId, id);
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw new BadRequestException({ name: ['Name is required.'] });
      }
      row.name = name;
    }
    if (dto.category !== undefined) row.category = dto.category;
    if (dto.quantity !== undefined) {
      row.quantity = Number(dto.quantity).toFixed(2);
    }
    if (dto.unit !== undefined) row.unit = dto.unit?.trim() || 'unit';
    if (dto.low_stock_threshold !== undefined) {
      row.low_stock_threshold =
        dto.low_stock_threshold === null
          ? null
          : Number(dto.low_stock_threshold).toFixed(2);
    }
    if (dto.notes !== undefined) row.notes = blankToNull(dto.notes);
    const saved = await this.inventoryRepository.save(row);
    return this.serialize(saved);
  }

  async remove(userId: string, id: string) {
    const row = await this.findOwned(userId, id);
    await this.inventoryRepository.remove(row);
    return { message: 'Inventory item deleted' };
  }

  private async findOwned(userId: string, id: string) {
    const row = await this.inventoryRepository.findOne({
      where: { id, user_id: userId },
    });
    if (!row) {
      throw new NotFoundException({
        detail: 'Inventory item not found',
        code: 'not_found',
      });
    }
    return row;
  }

  private serialize(row: FarmInventoryItem) {
    return {
      id: row.id,
      name: row.name,
      category: row.category,
      quantity: Number(row.quantity),
      unit: row.unit,
      low_stock_threshold:
        row.low_stock_threshold == null ? null : Number(row.low_stock_threshold),
      notes: row.notes,
      created_at: row.created_at.toISOString(),
      updated_at: row.updated_at.toISOString(),
    };
  }
}
