import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { paginate } from 'src/common/utils/pagination.util';
import { DataSource, Repository } from 'typeorm';
import { CreateLevelDto } from '../dto/create-level.dto';
import { LevelQueryDto } from '../dto/learning-query.dto';
import { UpdateLevelDto } from '../dto/update-level.dto';
import { Curriculum } from '../entities/curriculum.entity';
import { Level } from '../entities/level.entity';
import { Question } from '../entities/question.entity';
import { ReadingPassage } from '../entities/reading-passage.entity';
import {
  applySort,
  assertFreshUpdate,
  omitKeys,
  stripUndefined,
} from '../utils/learning-admin.util';

@Injectable()
export class LevelsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Level)
    private readonly levelRepository: Repository<Level>,
  ) {}

  async create(dto: CreateLevelDto) {
    await this.ensureCodeAvailable(dto.code);
    return {
      data: await this.levelRepository.save(this.levelRepository.create(dto)),
    };
  }

  async findAll(query: LevelQueryDto) {
    const qb = this.levelRepository
      .createQueryBuilder('level')
      .where('level.is_active = :isActive', {
        isActive: query.isActive ?? true,
      });

    if (query.search) {
      qb.andWhere('(level.code ILIKE :search OR level.name ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    applySort(
      qb,
      query.sortBy,
      query.sortOrder,
      {
        code: 'level.code',
        name: 'level.name',
        rank: 'level.rank',
        createdAt: 'level.created_at',
        updatedAt: 'level.updated_at',
      },
      'rank',
      'ASC',
    );

    return paginate(qb, query);
  }

  async findOne(id: string) {
    const level = await this.levelRepository.findOne({
      where: { id, isActive: true },
    });
    if (!level) throw new NotFoundException('Không tìm thấy cấp độ');
    return { data: level };
  }

  async update(id: string, dto: UpdateLevelDto) {
    const level = await this.findActive(id);
    assertFreshUpdate(level.updatedAt, dto.expectedUpdatedAt);
    if (dto.code && dto.code !== level.code) {
      await this.ensureCodeAvailable(dto.code);
    }
    const changes = omitKeys(dto, ['expectedUpdatedAt']);
    Object.assign(level, stripUndefined(changes));
    return { data: await this.levelRepository.save(level) };
  }

  async inactive(id: string) {
    const level = await this.findActive(id);
    await this.ensureNotReferenced(id);
    level.isActive = false;
    await this.levelRepository.save(level);
    return { data: { id: level.id, isActive: level.isActive } };
  }

  private async findActive(id: string) {
    const level = await this.levelRepository.findOne({
      where: { id, isActive: true },
    });
    if (!level) throw new NotFoundException('Không tìm thấy cấp độ');
    return level;
  }

  private async ensureCodeAvailable(code: string) {
    const existing = await this.levelRepository.findOne({ where: { code } });
    if (existing) throw new ConflictException('Mã cấp độ đã tồn tại');
  }

  private async ensureNotReferenced(id: string) {
    const [question, curriculum, passage] = await Promise.all([
      this.dataSource.getRepository(Question).exists({
        where: { difficultyLevelId: id, isActive: true },
      }),
      this.dataSource.getRepository(Curriculum).exists({
        where: { levelId: id, isActive: true },
      }),
      this.dataSource.getRepository(ReadingPassage).exists({
        where: { levelId: id, isActive: true },
      }),
    ]);

    if (question || curriculum || passage) {
      throw new ConflictException(
        'Cấp độ đang được nội dung active tham chiếu',
      );
    }
  }
}
