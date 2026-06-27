import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { paginate } from 'src/common/utils/pagination.util';
import { DataSource, Repository } from 'typeorm';
import { AttachQuestionToExamDto } from '../dto/attach-question-to-exam.dto';
import { CreateExamDto } from '../dto/create-exam.dto';
import { ExamQueryDto } from '../dto/learning-query.dto';
import { ReorderExamQuestionsDto } from '../dto/reorder-exam-questions.dto';
import { UpdateContentStatusDto } from '../dto/status.dto';
import { UpdateExamQuestionDto } from '../dto/update-exam-question.dto';
import { UpdateExamDto } from '../dto/update-exam.dto';
import { CurriculumExam } from '../entities/curriculum-exam.entity';
import { ExamQuestion } from '../entities/exam-question.entity';
import { Exam } from '../entities/exam.entity';
import { Question } from '../entities/question.entity';
import { ContentStatus } from '../enums/learning.enums';
import {
  applySort,
  assertFreshUpdate,
  omitKeys,
  stripUndefined,
} from '../utils/learning-admin.util';

@Injectable()
export class ExamsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Exam)
    private readonly examRepository: Repository<Exam>,
    @InjectRepository(ExamQuestion)
    private readonly examQuestionRepository: Repository<ExamQuestion>,
    @InjectRepository(Question)
    private readonly questionRepository: Repository<Question>,
  ) {}

  async create(dto: CreateExamDto) {
    await this.ensureCodeAvailable(dto.code);
    return {
      data: await this.examRepository.save(this.examRepository.create(dto)),
    };
  }

  async findAll(query: ExamQueryDto) {
    const qb = this.examRepository
      .createQueryBuilder('exam')
      .where('exam.is_active = :isActive', {
        isActive: query.isActive ?? true,
      });

    if (query.status) {
      qb.andWhere('exam.status = :status', { status: query.status });
    }
    if (query.search) {
      qb.andWhere('(exam.title ILIKE :search OR exam.code ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    applySort(
      qb,
      query.sortBy,
      query.sortOrder,
      {
        code: 'exam.code',
        title: 'exam.title',
        status: 'exam.status',
        createdAt: 'exam.created_at',
        updatedAt: 'exam.updated_at',
      },
      'createdAt',
      'DESC',
    );

    return paginate(qb, query);
  }

  async findOne(id: string) {
    const exam = await this.loadFullExam(id);
    if (!exam) throw new NotFoundException('Không tìm thấy bài thi');
    return { data: this.mapExam(exam) };
  }

  async update(id: string, dto: UpdateExamDto) {
    if (dto.status !== undefined) {
      throw new ConflictException('Vui lòng dùng API cập nhật trạng thái');
    }

    const exam = await this.findActiveExam(id);
    assertFreshUpdate(exam.updatedAt, dto.expectedUpdatedAt);
    if (dto.code && dto.code !== exam.code) {
      await this.ensureCodeAvailable(dto.code);
    }

    const changes = omitKeys(dto, ['expectedUpdatedAt']);
    Object.assign(exam, stripUndefined(changes));
    return { data: await this.examRepository.save(exam) };
  }

  async updateStatus(id: string, dto: UpdateContentStatusDto) {
    const exam = await this.findActiveExam(id);
    assertFreshUpdate(exam.updatedAt, dto.expectedUpdatedAt);
    if (dto.status === ContentStatus.PUBLISHED) {
      await this.ensurePublishable(id);
    }

    exam.status = dto.status;
    await this.examRepository.save(exam);
    return { data: this.mapExam(await this.loadFullExam(id)) };
  }

  async inactive(id: string) {
    const exam = await this.findActiveExam(id);
    await this.ensureCanInactive(exam);
    exam.isActive = false;
    await this.examRepository.save(exam);
    return { data: { id: exam.id, isActive: exam.isActive } };
  }

  async attachQuestion(examId: string, dto: AttachQuestionToExamDto) {
    const exam = await this.findActiveExam(examId);
    const question = await this.questionRepository.findOne({
      where: { id: dto.questionId, isActive: true },
    });
    if (!question) throw new NotFoundException('Không tìm thấy câu hỏi');

    await this.ensureQuestionAvailable(examId, dto.questionId);
    await this.ensureOrderAvailable(examId, dto.orderIndex, dto.questionId);

    let mapping = await this.examQuestionRepository.findOne({
      where: { examId, questionId: dto.questionId },
    });

    mapping = this.examQuestionRepository.create({
      ...mapping,
      examId,
      questionId: dto.questionId,
      orderIndex: dto.orderIndex,
      score: dto.score.toString(),
      isActive: true,
    });

    const saved = await this.examQuestionRepository.save(mapping);
    await this.ensurePublishedExamStillValid(exam);
    return { data: saved };
  }

  async updateQuestion(
    examId: string,
    questionId: string,
    dto: UpdateExamQuestionDto,
  ) {
    const exam = await this.findActiveExam(examId);
    const mapping = await this.findActiveMapping(examId, questionId);

    if (dto.orderIndex !== undefined) {
      await this.ensureOrderAvailable(examId, dto.orderIndex, questionId);
      mapping.orderIndex = dto.orderIndex;
    }
    if (dto.score !== undefined) mapping.score = dto.score.toString();

    const saved = await this.examQuestionRepository.save(mapping);
    await this.ensurePublishedExamStillValid(exam);
    return { data: saved };
  }

  async removeQuestion(examId: string, questionId: string) {
    const exam = await this.findActiveExam(examId);
    const mapping = await this.findActiveMapping(examId, questionId);
    mapping.isActive = false;
    await this.examQuestionRepository.save(mapping);
    await this.ensurePublishedExamStillValid(exam);

    return { data: { id: mapping.id, isActive: mapping.isActive } };
  }

  async reorderQuestions(examId: string, dto: ReorderExamQuestionsDto) {
    const exam = await this.findActiveExam(examId);
    const orderIndexes = dto.items.map((item) => item.orderIndex);
    if (new Set(orderIndexes).size !== orderIndexes.length) {
      throw new ConflictException('Thứ tự trong yêu cầu bị trùng');
    }

    const data = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(ExamQuestion);

      for (const item of dto.items) {
        const mapping = await repo.findOne({
          where: { examId, questionId: item.questionId, isActive: true },
        });
        if (!mapping) {
          throw new NotFoundException(
            'Không tìm thấy liên kết câu hỏi trong bài thi',
          );
        }

        const orderOwner = await repo.findOne({
          where: { examId, orderIndex: item.orderIndex, isActive: true },
        });
        if (orderOwner && orderOwner.questionId !== item.questionId) {
          throw new ConflictException(
            'Thứ tự câu hỏi trong bài thi đã tồn tại',
          );
        }

        mapping.orderIndex = item.orderIndex;
        await repo.save(mapping);
      }

      return repo.find({
        where: { examId, isActive: true },
        order: { orderIndex: 'ASC' },
      });
    });

    await this.ensurePublishedExamStillValid(exam);
    return { data };
  }

  private async loadFullExam(id: string) {
    const exam = await this.examRepository.findOne({
      where: { id, isActive: true },
      relations: { examQuestions: { question: true } },
      order: { examQuestions: { orderIndex: 'ASC' } },
    });
    if (exam) {
      exam.examQuestions = (exam.examQuestions ?? []).filter(
        (item) => item.isActive && item.question?.isActive,
      );
    }
    return exam;
  }

  private async findActiveExam(id: string) {
    const exam = await this.examRepository.findOne({
      where: { id, isActive: true },
    });
    if (!exam) throw new NotFoundException('Không tìm thấy bài thi');
    return exam;
  }

  private async findActiveMapping(examId: string, questionId: string) {
    const mapping = await this.examQuestionRepository.findOne({
      where: { examId, questionId, isActive: true },
    });
    if (!mapping) {
      throw new NotFoundException(
        'Không tìm thấy liên kết câu hỏi trong bài thi',
      );
    }
    return mapping;
  }

  private async ensureCodeAvailable(code: string) {
    const existing = await this.examRepository.findOne({ where: { code } });
    if (existing) throw new ConflictException('Mã bài thi đã tồn tại');
  }

  private async ensureQuestionAvailable(examId: string, questionId: string) {
    const existing = await this.examQuestionRepository.findOne({
      where: { examId, questionId, isActive: true },
    });
    if (existing) {
      throw new ConflictException('Câu hỏi đã có trong bài thi');
    }
  }

  private async ensureOrderAvailable(
    examId: string,
    orderIndex: number,
    questionId: string,
  ) {
    const existing = await this.examQuestionRepository.findOne({
      where: { examId, orderIndex, isActive: true },
    });
    if (existing && existing.questionId !== questionId) {
      throw new ConflictException('Thứ tự câu hỏi trong bài thi đã tồn tại');
    }
  }

  private async ensurePublishable(examId: string) {
    const exists = await this.examQuestionRepository
      .createQueryBuilder('examQuestion')
      .innerJoin('examQuestion.question', 'question')
      .where('examQuestion.exam_id = :examId', { examId })
      .andWhere('examQuestion.is_active = true')
      .andWhere('question.is_active = true')
      .andWhere('question.status = :status', {
        status: ContentStatus.PUBLISHED,
      })
      .getExists();

    if (!exists) {
      throw new ConflictException(
        'Bài thi cần ít nhất một câu hỏi published để publish',
      );
    }
  }

  private async ensurePublishedExamStillValid(exam: Exam) {
    if (exam.status === ContentStatus.PUBLISHED) {
      await this.ensurePublishable(exam.id);
    }
  }

  private async ensureCanInactive(exam: Exam) {
    if (exam.status !== ContentStatus.PUBLISHED) return;

    const exists = await this.dataSource
      .getRepository(CurriculumExam)
      .createQueryBuilder('curriculumExam')
      .innerJoin('curriculumExam.curriculum', 'curriculum')
      .where('curriculumExam.exam_id = :examId', { examId: exam.id })
      .andWhere('curriculumExam.is_active = true')
      .andWhere('curriculum.is_active = true')
      .getExists();
    if (exists) {
      throw new ConflictException(
        'Không thể xóa bài thi published đang nằm trong chương trình active',
      );
    }
  }

  private mapExam(exam?: Exam | null) {
    if (!exam) return exam;
    return {
      id: exam.id,
      code: exam.code,
      title: exam.title,
      description: exam.description,
      status: exam.status,
      timeLimitSeconds: exam.timeLimitSeconds,
      isActive: exam.isActive,
      questions: exam.examQuestions ?? [],
      createdAt: exam.createdAt,
      updatedAt: exam.updatedAt,
    };
  }
}
