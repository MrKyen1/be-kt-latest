import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Class } from 'src/modules/academic/entities/class.entity';
import { StudentClass } from 'src/modules/academic/entities/student-class.entity';
import { TeacherClass } from 'src/modules/academic/entities/teacher-class.entity';
import { Teacher } from 'src/modules/academic/entities/teacher.entity';
import { paginate } from 'src/common/utils/pagination.util';
import { RequestUser } from 'src/common/types/request-user.type';
import { DataSource } from 'typeorm';
import {
  CreateExamAssignmentDto,
  TeacherAssignmentAttemptsQueryDto,
  TeacherExamAssignmentQueryDto,
} from '../dto/teacher-exam-assignment.dto';
import { ExamAssignmentStudent } from '../entities/exam-assignment-student.entity';
import { ExamAssignment } from '../entities/exam-assignment.entity';
import { ExamAttemptAnswer } from '../entities/exam-attempt-answer.entity';
import { ExamAttempt } from '../entities/exam-attempt.entity';
import { Exam } from '../entities/exam.entity';
import {
  ContentStatus,
  ExamAssignmentStatus,
  ExamAttemptStatus,
} from '../enums/learning.enums';

@Injectable()
export class TeacherExamAssignmentsService {
  constructor(private readonly dataSource: DataSource) {}

  async create(user: RequestUser, dto: CreateExamAssignmentDto) {
    const teacher = await this.resolveTeacher(user.id);
    await this.ensureTeacherOwnsClass(teacher.id, dto.classId);

    const exam = await this.dataSource.getRepository(Exam).findOne({
      where: {
        id: dto.examId,
        isActive: true,
        status: ContentStatus.PUBLISHED,
      },
    });
    if (!exam) throw new NotFoundException('Không tìm thấy bài thi published');

    const studentIds = await this.resolveRecipientStudentIds(
      dto.classId,
      dto.studentIds,
    );
    if (!studentIds.length) {
      throw new ConflictException('Lớp chưa có học viên active để giao bài');
    }

    return this.dataSource.transaction(async (manager) => {
      const assignment = await manager.getRepository(ExamAssignment).save(
        manager.getRepository(ExamAssignment).create({
          examId: dto.examId,
          teacherId: teacher.id,
          classId: dto.classId,
          title: dto.title,
          instructions: dto.instructions,
          status: ExamAssignmentStatus.ACTIVE,
          isActive: true,
        }),
      );

      const recipients = await manager
        .getRepository(ExamAssignmentStudent)
        .save(
          studentIds.map((studentId) =>
            manager.getRepository(ExamAssignmentStudent).create({
              assignmentId: assignment.id,
              studentId,
            }),
          ),
        );

      return { data: { ...assignment, students: recipients } };
    });
  }

  async findAll(user: RequestUser, query: TeacherExamAssignmentQueryDto) {
    const qb = this.dataSource
      .getRepository(ExamAssignment)
      .createQueryBuilder('assignment')
      .leftJoinAndSelect('assignment.exam', 'exam')
      .leftJoinAndSelect('assignment.class', 'class')
      .leftJoinAndSelect('assignment.teacher', 'teacher')
      .leftJoinAndSelect('assignment.students', 'students')
      .where('assignment.is_active = true');

    if (!this.isLearningAdmin(user)) {
      const teacher = await this.resolveTeacher(user.id);
      qb.andWhere('assignment.teacher_id = :teacherId', {
        teacherId: teacher.id,
      });
    }
    if (query.classId) {
      qb.andWhere('assignment.class_id = :classId', { classId: query.classId });
    }
    if (query.examId) {
      qb.andWhere('assignment.exam_id = :examId', { examId: query.examId });
    }
    if (query.status) {
      qb.andWhere('assignment.status = :status', { status: query.status });
    }
    if (query.studentId) {
      qb.innerJoin('assignment.students', 'assignmentStudent');
      qb.andWhere('assignmentStudent.student_id = :studentId', {
        studentId: query.studentId,
      });
    }

    qb.orderBy('assignment.createdAt', 'DESC');
    return paginate(qb, query);
  }

  async findOne(user: RequestUser, id: string) {
    const assignment = await this.loadAssignment(id);
    await this.ensureCanAccessAssignment(user, assignment);
    return { data: assignment };
  }

  async cancel(user: RequestUser, id: string) {
    const assignment = await this.loadAssignment(id);
    await this.ensureCanAccessAssignment(user, assignment);
    assignment.status = ExamAssignmentStatus.CANCELLED;
    assignment.isActive = false;
    await this.dataSource.getRepository(ExamAssignment).save(assignment);
    return { data: { id: assignment.id, isActive: assignment.isActive } };
  }

  async findAttempts(
    user: RequestUser,
    id: string,
    query: TeacherAssignmentAttemptsQueryDto,
  ) {
    const assignment = await this.loadAssignment(id);
    await this.ensureCanAccessAssignment(user, assignment);

    const qb = this.dataSource
      .getRepository(ExamAttempt)
      .createQueryBuilder('attempt')
      .leftJoinAndSelect('attempt.student', 'student')
      .leftJoinAndSelect('student.user', 'studentUser')
      .where('attempt.assignment_id = :assignmentId', { assignmentId: id });

    if (query.studentId) {
      qb.andWhere('attempt.student_id = :studentId', {
        studentId: query.studentId,
      });
    }
    if (query.status) {
      qb.andWhere('attempt.status = :status', { status: query.status });
    }

    qb.orderBy('attempt.createdAt', 'DESC');
    return paginate(qb, query);
  }

  async analytics(user: RequestUser, id: string) {
    const assignment = await this.loadAssignment(id);
    await this.ensureCanAccessAssignment(user, assignment);

    const assignedCount = assignment.students?.length ?? 0;
    const submittedAttempts = await this.dataSource
      .getRepository(ExamAttempt)
      .createQueryBuilder('attempt')
      .where('attempt.assignment_id = :assignmentId', { assignmentId: id })
      .andWhere('attempt.status = :status', {
        status: ExamAttemptStatus.SUBMITTED,
      })
      .getMany();

    const submittedStudentIds = new Set(
      submittedAttempts.map((attempt) => attempt.studentId),
    );
    const scores = submittedAttempts.map((attempt) => Number(attempt.score));
    const percentages = submittedAttempts.map((attempt) =>
      Number(attempt.percentage),
    );

    const answerRows = await this.dataSource
      .getRepository(ExamAttemptAnswer)
      .createQueryBuilder('answer')
      .innerJoin('answer.attempt', 'attempt')
      .where('attempt.assignment_id = :assignmentId', { assignmentId: id })
      .andWhere('attempt.status = :status', {
        status: ExamAttemptStatus.SUBMITTED,
      })
      .getMany();

    const perQuestion = new Map<
      string,
      { questionId: string; total: number; correct: number }
    >();
    for (const answer of answerRows) {
      const item = perQuestion.get(answer.questionId) ?? {
        questionId: answer.questionId,
        total: 0,
        correct: 0,
      };
      item.total += 1;
      if (answer.isCorrect) item.correct += 1;
      perQuestion.set(answer.questionId, item);
    }

    return {
      data: {
        assignedCount,
        submittedCount: submittedStudentIds.size,
        attemptsCount: submittedAttempts.length,
        averageScore: this.average(scores),
        bestScore: scores.length ? Math.max(...scores) : 0,
        averagePercentage: this.average(percentages),
        bestPercentage: percentages.length ? Math.max(...percentages) : 0,
        scoreDistribution: this.scoreDistribution(percentages),
        perQuestion: [...perQuestion.values()].map((item) => ({
          ...item,
          correctnessRate: item.total
            ? Number(((item.correct / item.total) * 100).toFixed(2))
            : 0,
        })),
      },
    };
  }

  private async resolveTeacher(userId: string) {
    const teacher = await this.dataSource.getRepository(Teacher).findOne({
      where: { userId },
    });
    if (!teacher) throw new ForbiddenException('Cần hồ sơ giáo viên');
    return teacher;
  }

  private async ensureTeacherOwnsClass(teacherId: string, classId: string) {
    const [_class, teacherClass] = await Promise.all([
      this.dataSource.getRepository(Class).findOne({
        where: { id: classId, isActive: true },
      }),
      this.dataSource.getRepository(TeacherClass).findOne({
        where: { teacherId, classId, isActive: true },
      }),
    ]);
    if (!_class) throw new NotFoundException('Không tìm thấy lớp active');
    if (!teacherClass) {
      throw new ForbiddenException('Giáo viên không phụ trách lớp này');
    }
  }

  private async resolveRecipientStudentIds(
    classId: string,
    selectedStudentIds?: string[],
  ) {
    const rows = await this.dataSource.getRepository(StudentClass).find({
      where: { classId, isActive: true },
    });
    const activeStudentIds = rows.map((row) => row.studentId);

    if (!selectedStudentIds?.length) return activeStudentIds;

    if (new Set(selectedStudentIds).size !== selectedStudentIds.length) {
      throw new ConflictException('Danh sách học viên bị trùng');
    }

    const activeSet = new Set(activeStudentIds);
    const invalid = selectedStudentIds.filter((id) => !activeSet.has(id));
    if (invalid.length) {
      throw new NotFoundException(
        'Một hoặc nhiều học viên không thuộc lớp active',
      );
    }
    return selectedStudentIds;
  }

  private async loadAssignment(id: string) {
    const assignment = await this.dataSource
      .getRepository(ExamAssignment)
      .findOne({
        where: { id },
        relations: {
          exam: true,
          class: true,
          teacher: { user: true },
          students: { student: { user: true }, attempts: true },
        },
        order: { students: { assignedAt: 'ASC' } },
      });
    if (!assignment) throw new NotFoundException('Không tìm thấy assignment');
    assignment.students = (assignment.students ?? []).filter(
      (student) => student.isActive,
    );
    return assignment;
  }

  private async ensureCanAccessAssignment(
    user: RequestUser,
    assignment: ExamAssignment,
  ) {
    if (this.isLearningAdmin(user)) return;
    const teacher = await this.resolveTeacher(user.id);
    if (assignment.teacherId !== teacher.id) {
      throw new ForbiddenException('Không có quyền truy cập assignment này');
    }
  }

  private isLearningAdmin(user: RequestUser) {
    return user.permissions.includes('learning.manage');
  }

  private average(values: number[]) {
    if (!values.length) return 0;
    return Number(
      (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(
        2,
      ),
    );
  }

  private scoreDistribution(percentages: number[]) {
    const buckets = {
      '0-49': 0,
      '50-69': 0,
      '70-84': 0,
      '85-100': 0,
    };
    for (const value of percentages) {
      if (value < 50) buckets['0-49'] += 1;
      else if (value < 70) buckets['50-69'] += 1;
      else if (value < 85) buckets['70-84'] += 1;
      else buckets['85-100'] += 1;
    }
    return buckets;
  }
}
