import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { paginate } from 'src/common/utils/pagination.util';
import { DataSource, Repository } from 'typeorm';
import { CreateTagDto } from '../dto/create-tag.dto';
import { TagQueryDto } from '../dto/learning-query.dto';
import { UpdateTagDto } from '../dto/update-tag.dto';
import { QuestionTag } from '../entities/question-tag.entity';
import { Tag } from '../entities/tag.entity';
import {
  applySort,
  assertFreshUpdate,
  omitKeys,
  stripUndefined,
} from '../utils/learning-admin.util';

@Injectable()
export class TagsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Tag)
    private readonly tagRepository: Repository<Tag>,
  ) {}

  async create(dto: CreateTagDto) {
    await this.ensureCodeAvailable(dto.code);
    return {
      data: await this.tagRepository.save(this.tagRepository.create(dto)),
    };
  }

  async findAll(query: TagQueryDto) {
    const qb = this.tagRepository
      .createQueryBuilder('tag')
      .where('tag.is_active = :isActive', { isActive: query.isActive ?? true });

    if (query.search) {
      qb.andWhere('(tag.code ILIKE :search OR tag.name ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    applySort(
      qb,
      query.sortBy,
      query.sortOrder,
      {
        code: 'tag.code',
        name: 'tag.name',
        createdAt: 'tag.created_at',
        updatedAt: 'tag.updated_at',
      },
      'name',
      'ASC',
    );

    return paginate(qb, query);
  }

  async findOne(id: string) {
    const tag = await this.tagRepository.findOne({
      where: { id, isActive: true },
    });
    if (!tag) throw new NotFoundException('Không tìm thấy thẻ');
    return { data: tag };
  }

  async update(id: string, dto: UpdateTagDto) {
    const tag = await this.findActive(id);
    assertFreshUpdate(tag.updatedAt, dto.expectedUpdatedAt);
    if (dto.code && dto.code !== tag.code) {
      await this.ensureCodeAvailable(dto.code);
    }
    const changes = omitKeys(dto, ['expectedUpdatedAt']);
    Object.assign(tag, stripUndefined(changes));
    return { data: await this.tagRepository.save(tag) };
  }

  async inactive(id: string) {
    const tag = await this.findActive(id);
    await this.ensureNotReferenced(id);
    tag.isActive = false;
    await this.tagRepository.save(tag);
    return { data: { id: tag.id, isActive: tag.isActive } };
  }

  private async findActive(id: string) {
    const tag = await this.tagRepository.findOne({
      where: { id, isActive: true },
    });
    if (!tag) throw new NotFoundException('Không tìm thấy thẻ');
    return tag;
  }

  private async ensureCodeAvailable(code: string) {
    const existing = await this.tagRepository.findOne({ where: { code } });
    if (existing) throw new ConflictException('Mã thẻ đã tồn tại');
  }

  private async ensureNotReferenced(id: string) {
    const exists = await this.dataSource
      .getRepository(QuestionTag)
      .createQueryBuilder('questionTag')
      .innerJoin('questionTag.question', 'question')
      .where('questionTag.tag_id = :id', { id })
      .andWhere('question.is_active = true')
      .getExists();
    if (exists) {
      throw new ConflictException('Thẻ đang được câu hỏi tham chiếu');
    }
  }
}
