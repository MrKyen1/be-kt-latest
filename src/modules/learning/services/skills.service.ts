import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { paginate } from 'src/common/utils/pagination.util';
import { DataSource, Repository } from 'typeorm';
import { CreateSkillDto } from '../dto/create-skill.dto';
import { SkillQueryDto } from '../dto/learning-query.dto';
import { UpdateSkillDto } from '../dto/update-skill.dto';
import { Question } from '../entities/question.entity';
import { Skill } from '../entities/skill.entity';
import {
  applySort,
  assertFreshUpdate,
  omitKeys,
  stripUndefined,
} from '../utils/learning-admin.util';

@Injectable()
export class SkillsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Skill)
    private readonly skillRepository: Repository<Skill>,
  ) {}

  async create(dto: CreateSkillDto) {
    await this.ensureCodeAvailable(dto.code);
    return {
      data: await this.skillRepository.save(this.skillRepository.create(dto)),
    };
  }

  async findAll(query: SkillQueryDto) {
    const qb = this.skillRepository
      .createQueryBuilder('skill')
      .where('skill.is_active = :isActive', {
        isActive: query.isActive ?? true,
      });

    if (query.search) {
      qb.andWhere('(skill.code ILIKE :search OR skill.name ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    applySort(
      qb,
      query.sortBy,
      query.sortOrder,
      {
        code: 'skill.code',
        name: 'skill.name',
        createdAt: 'skill.created_at',
        updatedAt: 'skill.updated_at',
      },
      'name',
      'ASC',
    );

    return paginate(qb, query);
  }

  async findOne(id: string) {
    const skill = await this.skillRepository.findOne({
      where: { id, isActive: true },
    });
    if (!skill) throw new NotFoundException('Không tìm thấy kỹ năng');
    return { data: skill };
  }

  async update(id: string, dto: UpdateSkillDto) {
    const skill = await this.findActive(id);
    assertFreshUpdate(skill.updatedAt, dto.expectedUpdatedAt);
    if (dto.code && dto.code !== skill.code) {
      await this.ensureCodeAvailable(dto.code);
    }
    const changes = omitKeys(dto, ['expectedUpdatedAt']);
    Object.assign(skill, stripUndefined(changes));
    return { data: await this.skillRepository.save(skill) };
  }

  async inactive(id: string) {
    const skill = await this.findActive(id);
    await this.ensureNotReferenced(id);
    skill.isActive = false;
    await this.skillRepository.save(skill);
    return { data: { id: skill.id, isActive: skill.isActive } };
  }

  private async findActive(id: string) {
    const skill = await this.skillRepository.findOne({
      where: { id, isActive: true },
    });
    if (!skill) throw new NotFoundException('Không tìm thấy kỹ năng');
    return skill;
  }

  private async ensureCodeAvailable(code: string) {
    const existing = await this.skillRepository.findOne({ where: { code } });
    if (existing) throw new ConflictException('Mã kỹ năng đã tồn tại');
  }

  private async ensureNotReferenced(id: string) {
    const exists = await this.dataSource.getRepository(Question).exists({
      where: { skillId: id, isActive: true },
    });
    if (exists) {
      throw new ConflictException(
        'Kỹ năng đang được câu hỏi active tham chiếu',
      );
    }
  }
}
