import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { paginate } from 'src/common/utils/pagination.util';
import { DataSource, IsNull, Repository } from 'typeorm';
import { CreateTopicDto } from '../dto/create-topic.dto';
import { TopicQueryDto } from '../dto/learning-query.dto';
import { UpdateTopicDto } from '../dto/update-topic.dto';
import { Question } from '../entities/question.entity';
import { Topic } from '../entities/topic.entity';
import {
  applySort,
  assertFreshUpdate,
  omitKeys,
  stripUndefined,
} from '../utils/learning-admin.util';

@Injectable()
export class TopicsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Topic)
    private readonly topicRepository: Repository<Topic>,
  ) {}

  async create(dto: CreateTopicDto) {
    if (dto.parentId) await this.ensureParentExists(dto.parentId);
    await this.ensureCodeAvailable(dto.code, dto.parentId);
    return {
      data: await this.topicRepository.save(this.topicRepository.create(dto)),
    };
  }

  async findAll(query: TopicQueryDto) {
    const qb = this.topicRepository
      .createQueryBuilder('topic')
      .leftJoinAndSelect('topic.parent', 'parent')
      .where('topic.is_active = :isActive', {
        isActive: query.isActive ?? true,
      });

    if (query.parentId) {
      qb.andWhere('topic.parent_id = :parentId', { parentId: query.parentId });
    }

    if (query.search) {
      qb.andWhere('(topic.code ILIKE :search OR topic.name ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    applySort(
      qb,
      query.sortBy,
      query.sortOrder,
      {
        code: 'topic.code',
        name: 'topic.name',
        createdAt: 'topic.created_at',
        updatedAt: 'topic.updated_at',
      },
      'name',
      'ASC',
    );

    return paginate(qb, query);
  }

  async findOne(id: string) {
    const topic = await this.topicRepository.findOne({
      where: { id, isActive: true },
      relations: { parent: true, children: true },
    });
    if (!topic) throw new NotFoundException('Không tìm thấy chủ đề');
    topic.children = (topic.children ?? []).filter((child) => child.isActive);
    return { data: topic };
  }

  async update(id: string, dto: UpdateTopicDto) {
    const topic = await this.findActive(id);
    assertFreshUpdate(topic.updatedAt, dto.expectedUpdatedAt);
    const nextParentId =
      dto.parentId !== undefined ? dto.parentId : topic.parentId;

    if (nextParentId) {
      if (nextParentId === id) {
        throw new ConflictException('Chủ đề không thể là cha của chính nó');
      }
      await this.ensureParentExists(nextParentId);
    }

    if ((dto.code && dto.code !== topic.code) || dto.parentId !== undefined) {
      await this.ensureCodeAvailable(dto.code ?? topic.code, nextParentId, id);
    }

    const changes = omitKeys(dto, ['expectedUpdatedAt']);
    Object.assign(topic, stripUndefined(changes));
    return { data: await this.topicRepository.save(topic) };
  }

  async inactive(id: string) {
    const topic = await this.findActive(id);
    await this.ensureNotReferenced(id);
    topic.isActive = false;
    await this.topicRepository.save(topic);
    return { data: { id: topic.id, isActive: topic.isActive } };
  }

  private async findActive(id: string) {
    const topic = await this.topicRepository.findOne({
      where: { id, isActive: true },
    });
    if (!topic) throw new NotFoundException('Không tìm thấy chủ đề');
    return topic;
  }

  private async ensureParentExists(parentId: string) {
    const parent = await this.topicRepository.findOne({
      where: { id: parentId, isActive: true },
    });
    if (!parent) throw new NotFoundException('Không tìm thấy chủ đề cha');
  }

  private async ensureCodeAvailable(
    code: string,
    parentId?: string | null,
    excludeId?: string,
  ) {
    const existing = await this.topicRepository.findOne({
      where: {
        code,
        parentId: parentId ?? IsNull(),
      },
    });

    if (existing && existing.id !== excludeId) {
      throw new ConflictException('Mã chủ đề đã tồn tại trong chủ đề cha này');
    }
  }

  private async ensureNotReferenced(id: string) {
    const [question, child] = await Promise.all([
      this.dataSource.getRepository(Question).exists({
        where: { topicId: id, isActive: true },
      }),
      this.topicRepository.exists({
        where: { parentId: id, isActive: true },
      }),
    ]);

    if (question || child) {
      throw new ConflictException(
        'Chủ đề đang được nội dung active tham chiếu',
      );
    }
  }
}
