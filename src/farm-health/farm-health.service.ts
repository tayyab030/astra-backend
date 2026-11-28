import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AnimalsService } from '../animals/animals.service';
import { CreateFarmHealthDto, UpdateFarmHealthDto } from './dto/farm-health.dto';
import { FarmHealthRecord } from './entities/farm-health-record.entity';

function addDays(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate.slice(0, 10);
  const utc = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days),
  );
  const year = utc.getUTCFullYear();
  const month = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const day = String(utc.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function blankToNull(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

@Injectable()
export class FarmHealthService {
  constructor(
    @InjectRepository(FarmHealthRecord)
    private readonly healthRepository: Repository<FarmHealthRecord>,
    private readonly animalsService: AnimalsService,
  ) {}

  async list(userId: string) {
    const rows = await this.healthRepository.find({
      where: { user_id: userId },
      order: { date: 'DESC', created_at: 'DESC' },
    });
    return rows.map((row) => this.serialize(row));
  }

  async getOne(userId: string, id: string) {
    const row = await this.findOwned(userId, id);
    return this.serialize(row);
  }

  async create(userId: string, dto: CreateFarmHealthDto) {
    const productName = dto.product_name.trim();
    if (!productName) {
      throw new BadRequestException({
        product_name: ['Product name is required.'],
      });
    }
    const links = await this.resolveLinks(userId, dto.animal_id, dto.group_id);
    const withdrawalDays = dto.withdrawal_days ?? null;
    const row = this.healthRepository.create({
      user_id: userId,
      kind: dto.kind,
      product_name: productName,
      date: dto.date.slice(0, 10),
      next_due: dto.next_due ? dto.next_due.slice(0, 10) : null,
      withdrawal_days: withdrawalDays,
      withdrawal_until:
        withdrawalDays == null ? null : addDays(dto.date, withdrawalDays),
      dose: blankToNull(dto.dose),
      route: dto.route ?? null,
      batch_number: blankToNull(dto.batch_number),
      status: dto.status ?? 'completed',
      animal_id: links.animal_id,
      animal_tag: links.animal_tag,
      group_id: links.group_id,
      group_name: links.group_name,
      notes: blankToNull(dto.notes),
    });
    const saved = await this.healthRepository.save(row);
    return this.serialize(saved);
  }

  async update(userId: string, id: string, dto: UpdateFarmHealthDto) {
    const row = await this.findOwned(userId, id);

    if (dto.kind !== undefined) row.kind = dto.kind;
    if (dto.product_name !== undefined) {
      const productName = dto.product_name.trim();
      if (!productName) {
        throw new BadRequestException({
          product_name: ['Product name is required.'],
        });
      }
      row.product_name = productName;
    }
    if (dto.date !== undefined) row.date = dto.date.slice(0, 10);
    if (dto.next_due !== undefined) {
      row.next_due = dto.next_due ? dto.next_due.slice(0, 10) : null;
    }
    if (dto.dose !== undefined) row.dose = blankToNull(dto.dose);
    if (dto.route !== undefined) row.route = dto.route ?? null;
    if (dto.batch_number !== undefined) {
      row.batch_number = blankToNull(dto.batch_number);
    }
    if (dto.status !== undefined) row.status = dto.status;
    if (dto.notes !== undefined) row.notes = blankToNull(dto.notes);

    if (dto.animal_id !== undefined || dto.group_id !== undefined) {
      const nextAnimal =
        dto.animal_id !== undefined ? dto.animal_id : row.animal_id;
      const nextGroup = dto.group_id !== undefined ? dto.group_id : row.group_id;
      const links = await this.resolveLinks(userId, nextAnimal, nextGroup);
      row.animal_id = links.animal_id;
      row.animal_tag = links.animal_tag;
      row.group_id = links.group_id;
      row.group_name = links.group_name;
    }

    if (dto.withdrawal_days !== undefined || dto.date !== undefined) {
      const days =
        dto.withdrawal_days !== undefined
          ? dto.withdrawal_days
          : row.withdrawal_days;
      row.withdrawal_days = days ?? null;
      row.withdrawal_until =
        row.withdrawal_days == null
          ? null
          : addDays(row.date, row.withdrawal_days);
    }

    const saved = await this.healthRepository.save(row);
    return this.serialize(saved);
  }

  async remove(userId: string, id: string) {
    const row = await this.findOwned(userId, id);
    await this.healthRepository.remove(row);
    return { message: 'Health record deleted' };
  }

  private async resolveLinks(
    userId: string,
    animalId?: string | null,
    groupId?: string | null,
  ) {
    const animal_id = animalId || null;
    const group_id = groupId || null;
    if (!animal_id && !group_id) {
      throw new BadRequestException({
        detail: 'Link this record to an animal or a group you own.',
      });
    }
    if (animal_id && group_id) {
      throw new BadRequestException({
        detail: 'Link this record to one animal or one group.',
      });
    }
    if (animal_id) {
      const animal = await this.animalsService.getAnimal(userId, animal_id);
      return {
        animal_id,
        animal_tag: animal.tag,
        group_id: null,
        group_name: null,
      };
    }
    const group = await this.animalsService.getGroup(userId, group_id!);
    return {
      animal_id: null,
      animal_tag: null,
      group_id,
      group_name: group.name,
    };
  }

  private async findOwned(userId: string, id: string) {
    const row = await this.healthRepository.findOne({
      where: { id, user_id: userId },
    });
    if (!row) {
      throw new NotFoundException({
        detail: 'Health record not found',
        code: 'not_found',
      });
    }
    return row;
  }

  private serialize(row: FarmHealthRecord) {
    return {
      id: row.id,
      kind: row.kind,
      product_name: row.product_name,
      date: row.date,
      next_due: row.next_due,
      withdrawal_days: row.withdrawal_days,
      withdrawal_until: row.withdrawal_until,
      dose: row.dose,
      route: row.route,
      batch_number: row.batch_number,
      status: row.status,
      animal_id: row.animal_id,
      animal_tag: row.animal_tag,
      group_id: row.group_id,
      group_name: row.group_name,
      notes: row.notes,
      created_at: row.created_at.toISOString(),
      updated_at: row.updated_at.toISOString(),
    };
  }
}
