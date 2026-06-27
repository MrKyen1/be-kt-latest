import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { paginate } from 'src/common/utils/pagination.util';
import { DataSource, Repository } from 'typeorm';
import { CreateReadingPassageDto } from '../dto/create-reading-passage.dto';
import { ReadingPassageQueryDto } from '../dto/learning-query.dto';
import { UpdateReadingPassageDto } from '../dto/update-reading-passage.dto';
import { Level } from '../entities/level.entity';
import { ReadingComprehensionQuestion } from '../entities/reading-comprehension-question.entity';
import { ReadingPassage } from '../entities/reading-passage.entity';
import {
  applySort,
  assertFreshUpdate,
  omitKeys,
  stripUndefined,
} from '../utils/learning-admin.util';

@Injectable()
export class ReadingPassagesService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(ReadingPassage)
    private readonly readingPassageRepository: Repository<ReadingPassage>,
    @InjectRepository(Level)
    private readonly levelRepository: Repository<Level>,
  ) {}

  async create(dto: CreateReadingPassageDto) {
    if (dto.levelId) await this.ensureLevelExists(dto.levelId);
    const passage = this.readingPassageRepository.create(dto);
    return { data: await this.readingPassageRepository.save(passage) };
  }

  async findAll(query: ReadingPassageQueryDto) {
    const qb = this.readingPassageRepository
      .createQueryBuilder('passage')
      .leftJoinAndSelect('passage.level', 'level')
      .where('passage.is_active = :isActive', {
        isActive: query.isActive ?? true,
      });

    if (query.levelId) {
      qb.andWhere('passage.level_id = :levelId', { levelId: query.levelId });
    }

    if (query.search) {
      qb.andWhere(
        '(passage.title ILIKE :search OR passage.content ILIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    applySort(
      qb,
      query.sortBy,
      query.sortOrder,
      {
        title: 'passage.title',
        createdAt: 'passage.created_at',
        updatedAt: 'passage.updated_at',
      },
      'createdAt',
      'DESC',
    );

    return paginate(qb, query);
  }

  async findOne(id: string) {
    const passage = await this.readingPassageRepository.findOne({
      where: { id, isActive: true },
      relations: { level: true },
    });
    if (!passage) throw new NotFoundException('Không tìm thấy bài đọc');
    return { data: passage };
  }

  async update(id: string, dto: UpdateReadingPassageDto) {
    const passage = await this.findActive(id);
    assertFreshUpdate(passage.updatedAt, dto.expectedUpdatedAt);
    if (dto.levelId) await this.ensureLevelExists(dto.levelId);
    const changes = omitKeys(dto, ['expectedUpdatedAt']);
    Object.assign(passage, stripUndefined(changes));
    return { data: await this.readingPassageRepository.save(passage) };
  }

  async inactive(id: string) {
    const passage = await this.findActive(id);
    await this.ensureNotReferenced(id);
    passage.isActive = false;
    await this.readingPassageRepository.save(passage);
    return { data: { id: passage.id, isActive: passage.isActive } };
  }

  private async findActive(id: string) {
    const passage = await this.readingPassageRepository.findOne({
      where: { id, isActive: true },
    });
    if (!passage) throw new NotFoundException('Không tìm thấy bài đọc');
    return passage;
  }

  private async ensureLevelExists(levelId: string) {
    const level = await this.levelRepository.findOne({
      where: { id: levelId, isActive: true },
    });
    if (!level) throw new NotFoundException('Không tìm thấy cấp độ');
  }

  private async ensureNotReferenced(id: string) {
    const exists = await this.dataSource
      .getRepository(ReadingComprehensionQuestion)
      .createQueryBuilder('detail')
      .innerJoin('detail.question', 'question')
      .where('detail.passage_id = :id', { id })
      .andWhere('question.is_active = true')
      .getExists();
    if (exists) {
      throw new ConflictException('Bài đọc đang được câu hỏi tham chiếu');
    }
  }
}
