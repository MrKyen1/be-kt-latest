import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { paginate } from 'src/common/utils/pagination.util';
import { DataSource, Repository } from 'typeorm';
import { AttachExamToCurriculumDto } from '../dto/attach-exam-to-curriculum.dto';
import { CreateCurriculumDto } from '../dto/create-curriculum.dto';
import { CurriculumQueryDto } from '../dto/learning-query.dto';
import { ReorderCurriculumExamsDto } from '../dto/reorder-curriculum-exams.dto';
import { UpdateContentStatusDto } from '../dto/status.dto';
import { UpdateCurriculumExamDto } from '../dto/update-curriculum-exam.dto';
import { UpdateCurriculumDto } from '../dto/update-curriculum.dto';
import { CurriculumExam } from '../entities/curriculum-exam.entity';
import { Curriculum } from '../entities/curriculum.entity';
import { Exam } from '../entities/exam.entity';
import { ContentStatus } from '../enums/learning.enums';
import {
  applySort,
  assertFreshUpdate,
  omitKeys,
  stripUndefined,
} from '../utils/learning-admin.util';

@Injectable()
export class CurriculumsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Curriculum)
    private readonly curriculumRepository: Repository<Curriculum>,
    @InjectRepository(CurriculumExam)
    private readonly curriculumExamRepository: Repository<CurriculumExam>,
    @InjectRepository(Exam)
    private readonly examRepository: Repository<Exam>,
  ) {}

  async create(dto: CreateCurriculumDto) {
    await this.ensureCodeAvailable(dto.code);
    const curriculum = this.curriculumRepository.create(dto);
    return { data: await this.curriculumRepository.save(curriculum) };
  }

  async findAll(query: CurriculumQueryDto) {
    const qb = this.curriculumRepository
      .createQueryBuilder('curriculum')
      .where('curriculum.is_active = :isActive', {
        isActive: query.isActive ?? true,
      });

    if (query.status) {
      qb.andWhere('curriculum.status = :status', { status: query.status });
    }
    if (query.levelId) {
      qb.andWhere('curriculum.level_id = :levelId', { levelId: query.levelId });
    }
    if (query.search) {
      qb.andWhere(
        '(curriculum.title ILIKE :search OR curriculum.code ILIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    applySort(
      qb,
      query.sortBy,
      query.sortOrder,
      {
        code: 'curriculum.code',
        title: 'curriculum.title',
        status: 'curriculum.status',
        createdAt: 'curriculum.created_at',
        updatedAt: 'curriculum.updated_at',
      },
      'createdAt',
      'DESC',
    );

    return paginate(qb, query);
  }

  async findOne(id: string) {
    const curriculum = await this.loadFullCurriculum(id);
    if (!curriculum)
      throw new NotFoundException('Không tìm thấy chương trình học');
    return { data: this.mapCurriculum(curriculum) };
  }

  async update(id: string, dto: UpdateCurriculumDto) {
    if (dto.status !== undefined) {
      throw new ConflictException('Vui lòng dùng API cập nhật trạng thái');
    }

    const curriculum = await this.findActiveCurriculum(id);
    assertFreshUpdate(curriculum.updatedAt, dto.expectedUpdatedAt);
    if (dto.code && dto.code !== curriculum.code) {
      await this.ensureCodeAvailable(dto.code);
    }

    const changes = omitKeys(dto, ['expectedUpdatedAt']);
    Object.assign(curriculum, stripUndefined(changes));
    return { data: await this.curriculumRepository.save(curriculum) };
  }

  async updateStatus(id: string, dto: UpdateContentStatusDto) {
    const curriculum = await this.findActiveCurriculum(id);
    assertFreshUpdate(curriculum.updatedAt, dto.expectedUpdatedAt);
    if (dto.status === ContentStatus.PUBLISHED) {
      await this.ensurePublishable(id);
    }

    curriculum.status = dto.status;
    await this.curriculumRepository.save(curriculum);
    return { data: this.mapCurriculum(await this.loadFullCurriculum(id)) };
  }

  async inactive(id: string) {
    const curriculum = await this.findActiveCurriculum(id);
    curriculum.isActive = false;
    await this.curriculumRepository.save(curriculum);
    return { data: { id: curriculum.id, isActive: curriculum.isActive } };
  }

  async attachExam(curriculumId: string, dto: AttachExamToCurriculumDto) {
    const curriculum = await this.findActiveCurriculum(curriculumId);
    this.validateAvailability(dto.availableFrom, dto.availableUntil);

    const exam = await this.examRepository.findOne({
      where: { id: dto.examId, isActive: true },
    });
    if (!exam) throw new NotFoundException('Không tìm thấy bài thi');

    await this.ensureExamAvailable(curriculumId, dto.examId);
    await this.ensureOrderAvailable(curriculumId, dto.orderIndex, dto.examId);

    let mapping = await this.curriculumExamRepository.findOne({
      where: { curriculumId, examId: dto.examId },
    });

    mapping = this.curriculumExamRepository.create({
      ...mapping,
      curriculumId,
      examId: dto.examId,
      orderIndex: dto.orderIndex,
      isRequired: dto.isRequired ?? mapping?.isRequired ?? true,
      availableFrom: dto.availableFrom,
      availableUntil: dto.availableUntil,
      isActive: true,
    });

    const saved = await this.curriculumExamRepository.save(mapping);
    await this.ensurePublishedCurriculumStillValid(curriculum);
    return { data: saved };
  }

  async updateExam(
    curriculumId: string,
    examId: string,
    dto: UpdateCurriculumExamDto,
  ) {
    const curriculum = await this.findActiveCurriculum(curriculumId);
    const mapping = await this.findActiveMapping(curriculumId, examId);
    this.validateAvailability(
      dto.availableFrom ?? mapping.availableFrom,
      dto.availableUntil ?? mapping.availableUntil,
    );

    if (dto.orderIndex !== undefined) {
      await this.ensureOrderAvailable(curriculumId, dto.orderIndex, examId);
      mapping.orderIndex = dto.orderIndex;
    }
    if (dto.isRequired !== undefined) mapping.isRequired = dto.isRequired;
    if (dto.availableFrom !== undefined)
      mapping.availableFrom = dto.availableFrom;
    if (dto.availableUntil !== undefined) {
      mapping.availableUntil = dto.availableUntil;
    }

    const saved = await this.curriculumExamRepository.save(mapping);
    await this.ensurePublishedCurriculumStillValid(curriculum);
    return { data: saved };
  }

  async removeExam(curriculumId: string, examId: string) {
    const curriculum = await this.findActiveCurriculum(curriculumId);
    const mapping = await this.findActiveMapping(curriculumId, examId);
    mapping.isActive = false;
    await this.curriculumExamRepository.save(mapping);
    await this.ensurePublishedCurriculumStillValid(curriculum);

    return { data: { id: mapping.id, isActive: mapping.isActive } };
  }

  async reorderExams(curriculumId: string, dto: ReorderCurriculumExamsDto) {
    const curriculum = await this.findActiveCurriculum(curriculumId);
    const orderIndexes = dto.items.map((item) => item.orderIndex);
    if (new Set(orderIndexes).size !== orderIndexes.length) {
      throw new ConflictException('Thứ tự trong yêu cầu bị trùng');
    }

    const data = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(CurriculumExam);

      for (const item of dto.items) {
        const mapping = await repo.findOne({
          where: { curriculumId, examId: item.examId, isActive: true },
        });
        if (!mapping) {
          throw new NotFoundException(
            'Không tìm thấy liên kết bài thi trong chương trình học',
          );
        }

        const orderOwner = await repo.findOne({
          where: { curriculumId, orderIndex: item.orderIndex, isActive: true },
        });
        if (orderOwner && orderOwner.examId !== item.examId) {
          throw new ConflictException(
            'Thứ tự bài thi trong chương trình đã tồn tại',
          );
        }

        mapping.orderIndex = item.orderIndex;
        await repo.save(mapping);
      }

      return repo.find({
        where: { curriculumId, isActive: true },
        order: { orderIndex: 'ASC' },
      });
    });

    await this.ensurePublishedCurriculumStillValid(curriculum);
    return { data };
  }

  private async loadFullCurriculum(id: string) {
    const curriculum = await this.curriculumRepository.findOne({
      where: { id, isActive: true },
      relations: { level: true, curriculumExams: { exam: true } },
      order: { curriculumExams: { orderIndex: 'ASC' } },
    });
    if (curriculum) {
      curriculum.curriculumExams = (curriculum.curriculumExams ?? []).filter(
        (item) => item.isActive && item.exam?.isActive,
      );
    }
    return curriculum;
  }

  private async findActiveCurriculum(id: string) {
    const curriculum = await this.curriculumRepository.findOne({
      where: { id, isActive: true },
    });
    if (!curriculum)
      throw new NotFoundException('Không tìm thấy chương trình học');
    return curriculum;
  }

  private async findActiveMapping(curriculumId: string, examId: string) {
    const mapping = await this.curriculumExamRepository.findOne({
      where: { curriculumId, examId, isActive: true },
    });
    if (!mapping) {
      throw new NotFoundException(
        'Không tìm thấy liên kết bài thi trong chương trình học',
      );
    }
    return mapping;
  }

  private async ensureCodeAvailable(code: string) {
    const existing = await this.curriculumRepository.findOne({
      where: { code },
    });
    if (existing) throw new ConflictException('Mã chương trình học đã tồn tại');
  }

  private async ensureExamAvailable(curriculumId: string, examId: string) {
    const existing = await this.curriculumExamRepository.findOne({
      where: { curriculumId, examId, isActive: true },
    });
    if (existing)
      throw new ConflictException('Bài thi đã có trong chương trình');
  }

  private async ensureOrderAvailable(
    curriculumId: string,
    orderIndex: number,
    examId: string,
  ) {
    const existing = await this.curriculumExamRepository.findOne({
      where: { curriculumId, orderIndex, isActive: true },
    });
    if (existing && existing.examId !== examId) {
      throw new ConflictException(
        'Thứ tự bài thi trong chương trình đã tồn tại',
      );
    }
  }

  private async ensurePublishable(curriculumId: string) {
    const exists = await this.curriculumExamRepository
      .createQueryBuilder('curriculumExam')
      .innerJoin('curriculumExam.exam', 'exam')
      .where('curriculumExam.curriculum_id = :curriculumId', { curriculumId })
      .andWhere('curriculumExam.is_active = true')
      .andWhere('exam.is_active = true')
      .andWhere('exam.status = :status', { status: ContentStatus.PUBLISHED })
      .getExists();

    if (!exists) {
      throw new ConflictException(
        'Chương trình cần ít nhất một bài thi published để publish',
      );
    }
  }

  private async ensurePublishedCurriculumStillValid(curriculum: Curriculum) {
    if (curriculum.status === ContentStatus.PUBLISHED) {
      await this.ensurePublishable(curriculum.id);
    }
  }

  private validateAvailability(from?: Date | null, until?: Date | null) {
    if (from && until && from.getTime() >= until.getTime()) {
      throw new ConflictException('availableFrom phải nhỏ hơn availableUntil');
    }
  }

  private mapCurriculum(curriculum?: Curriculum | null) {
    if (!curriculum) return curriculum;
    return {
      id: curriculum.id,
      code: curriculum.code,
      title: curriculum.title,
      description: curriculum.description,
      levelId: curriculum.levelId,
      level: curriculum.level,
      status: curriculum.status,
      isActive: curriculum.isActive,
      exams: curriculum.curriculumExams ?? [],
      createdAt: curriculum.createdAt,
      updatedAt: curriculum.updatedAt,
    };
  }
}
