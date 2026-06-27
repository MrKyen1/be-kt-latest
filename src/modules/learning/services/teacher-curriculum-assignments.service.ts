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
  CreateCurriculumAssignmentDto,
  TeacherCurriculumAssignmentQueryDto,
} from '../dto/teacher-curriculum-assignment.dto';
import { CurriculumAssignmentStudent } from '../entities/curriculum-assignment-student.entity';
import { CurriculumAssignment } from '../entities/curriculum-assignment.entity';
import { CurriculumExam } from '../entities/curriculum-exam.entity';
import { Curriculum } from '../entities/curriculum.entity';
import { StudentCurriculumExamProgress } from '../entities/student-curriculum-exam-progress.entity';
import {
  ContentStatus,
  CurriculumAssignmentStatus,
  CurriculumExamProgressStatus,
} from '../enums/learning.enums';

@Injectable()
export class TeacherCurriculumAssignmentsService {
  constructor(private readonly dataSource: DataSource) {}

  async create(user: RequestUser, dto: CreateCurriculumAssignmentDto) {
    const teacher = await this.resolveTeacher(user.id);
    await this.ensureTeacherOwnsClass(teacher.id, dto.classId);

    const curriculum = await this.dataSource.getRepository(Curriculum).findOne({
      where: {
        id: dto.curriculumId,
        isActive: true,
        status: ContentStatus.PUBLISHED,
      },
    });
    if (!curriculum) {
      throw new NotFoundException(
        'KhÃ´ng tÃ¬m tháº¥y chÆ°Æ¡ng trÃ¬nh published',
      );
    }

    const curriculumExams = await this.loadAssignableCurriculumExams(
      dto.curriculumId,
    );
    if (!curriculumExams.length) {
      throw new ConflictException(
        'ChÆ°Æ¡ng trÃ¬nh chÆ°a cÃ³ bÃ i thi published Ä‘á»ƒ giao',
      );
    }

    const studentIds = await this.resolveRecipientStudentIds(
      dto.classId,
      dto.studentIds,
    );
    if (!studentIds.length) {
      throw new ConflictException(
        'Lá»›p chÆ°a cÃ³ há»c viÃªn active Ä‘á»ƒ giao',
      );
    }
    await this.ensureStudentsNotAssigned(dto.curriculumId, studentIds);

    return this.dataSource.transaction(async (manager) => {
      const assignment = await manager.getRepository(CurriculumAssignment).save(
        manager.getRepository(CurriculumAssignment).create({
          curriculumId: dto.curriculumId,
          teacherId: teacher.id,
          classId: dto.classId,
          title: dto.title,
          instructions: dto.instructions,
          status: CurriculumAssignmentStatus.ACTIVE,
          isActive: true,
        }),
      );

      const requiredCount = curriculumExams.filter(
        (item) => item.isRequired,
      ).length;
      const students = await manager
        .getRepository(CurriculumAssignmentStudent)
        .save(
          studentIds.map((studentId) =>
            manager.getRepository(CurriculumAssignmentStudent).create({
              assignmentId: assignment.id,
              curriculumId: dto.curriculumId,
              studentId,
              totalRequiredExamsCount: requiredCount,
              progressPercentage: requiredCount ? '0' : '100.00',
            }),
          ),
        );

      await manager.getRepository(StudentCurriculumExamProgress).save(
        students.flatMap((student) =>
          curriculumExams.map((curriculumExam) =>
            manager.getRepository(StudentCurriculumExamProgress).create({
              assignmentStudentId: student.id,
              studentId: student.studentId,
              curriculumId: dto.curriculumId,
              examId: curriculumExam.examId,
              curriculumExamId: curriculumExam.id,
              status: CurriculumExamProgressStatus.AVAILABLE,
            }),
          ),
        ),
      );

      return { data: { ...assignment, students } };
    });
  }

  async findAll(user: RequestUser, query: TeacherCurriculumAssignmentQueryDto) {
    const qb = this.dataSource
      .getRepository(CurriculumAssignment)
      .createQueryBuilder('assignment')
      .leftJoinAndSelect('assignment.curriculum', 'curriculum')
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
    if (query.curriculumId) {
      qb.andWhere('assignment.curriculum_id = :curriculumId', {
        curriculumId: query.curriculumId,
      });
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

    await this.dataSource.transaction(async (manager) => {
      assignment.status = CurriculumAssignmentStatus.CANCELLED;
      assignment.isActive = false;
      await manager.getRepository(CurriculumAssignment).save(assignment);

      await manager
        .getRepository(CurriculumAssignmentStudent)
        .createQueryBuilder()
        .update(CurriculumAssignmentStudent)
        .set({ isActive: false })
        .where('assignment_id = :assignmentId', { assignmentId: id })
        .execute();
    });

    return { data: { id: assignment.id, isActive: false } };
  }

  async analytics(user: RequestUser, id: string) {
    const assignment = await this.loadAssignment(id);
    await this.ensureCanAccessAssignment(user, assignment);

    const students = assignment.students ?? [];
    const assignedCount = students.length;
    const completedCount = students.filter(
      (student) => student.completedAt,
    ).length;
    const percentages = students.map((student) =>
      Number(student.progressPercentage),
    );

    return {
      data: {
        assignedCount,
        completedCount,
        inProgressCount: assignedCount - completedCount,
        averageProgress: this.average(percentages),
      },
    };
  }

  private async loadAssignableCurriculumExams(curriculumId: string) {
    return this.dataSource
      .getRepository(CurriculumExam)
      .find({
        where: { curriculumId, isActive: true },
        relations: { exam: true },
        order: { orderIndex: 'ASC' },
      })
      .then((rows) =>
        rows.filter(
          (row) =>
            row.exam?.isActive && row.exam.status === ContentStatus.PUBLISHED,
        ),
      );
  }

  private async resolveTeacher(userId: string) {
    const teacher = await this.dataSource.getRepository(Teacher).findOne({
      where: { userId },
    });
    if (!teacher) throw new ForbiddenException('Cáº§n há»“ sÆ¡ giÃ¡o viÃªn');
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
    if (!_class) throw new NotFoundException('KhÃ´ng tÃ¬m tháº¥y lá»›p active');
    if (!teacherClass) {
      throw new ForbiddenException(
        'GiÃ¡o viÃªn khÃ´ng phá»¥ trÃ¡ch lá»›p nÃ y',
      );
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
      throw new ConflictException('Danh sÃ¡ch há»c viÃªn bá»‹ trÃ¹ng');
    }

    const activeSet = new Set(activeStudentIds);
    const invalid = selectedStudentIds.filter((id) => !activeSet.has(id));
    if (invalid.length) {
      throw new NotFoundException(
        'Má»™t hoáº·c nhiá»u há»c viÃªn khÃ´ng thuá»™c lá»›p active',
      );
    }
    return selectedStudentIds;
  }

  private async ensureStudentsNotAssigned(
    curriculumId: string,
    studentIds: string[],
  ) {
    const existing = await this.dataSource
      .getRepository(CurriculumAssignmentStudent)
      .find({
        where: studentIds.map((studentId) => ({
          curriculumId,
          studentId,
          isActive: true,
        })),
      });
    if (existing.length) {
      throw new ConflictException(
        'Má»™t hoáº·c nhiá»u há»c viÃªn Ä‘Ã£ Ä‘Æ°á»£c giao chÆ°Æ¡ng trÃ¬nh nÃ y',
      );
    }
  }

  private async loadAssignment(id: string) {
    const assignment = await this.dataSource
      .getRepository(CurriculumAssignment)
      .findOne({
        where: { id },
        relations: {
          curriculum: true,
          class: true,
          teacher: { user: true },
          students: {
            student: { user: true },
            examProgress: { exam: true, curriculumExam: true },
          },
        },
        order: {
          students: {
            assignedAt: 'ASC',
            examProgress: { curriculumExam: { orderIndex: 'ASC' } },
          },
        },
      });
    if (!assignment) {
      throw new NotFoundException('KhÃ´ng tÃ¬m tháº¥y curriculum assignment');
    }
    assignment.students = (assignment.students ?? []).filter(
      (student) => student.isActive,
    );
    return assignment;
  }

  private async ensureCanAccessAssignment(
    user: RequestUser,
    assignment: CurriculumAssignment,
  ) {
    if (this.isLearningAdmin(user)) return;
    const teacher = await this.resolveTeacher(user.id);
    if (assignment.teacherId !== teacher.id) {
      throw new ForbiddenException(
        'KhÃ´ng cÃ³ quyá»n truy cáº­p assignment nÃ y',
      );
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
}
