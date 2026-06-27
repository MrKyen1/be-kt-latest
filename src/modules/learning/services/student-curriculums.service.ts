import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Student } from 'src/modules/academic/entities/student.entity';
import { paginate } from 'src/common/utils/pagination.util';
import { RequestUser } from 'src/common/types/request-user.type';
import { DataSource } from 'typeorm';
import { StudentCurriculumQueryDto } from '../dto/student-curriculum.dto';
import { CurriculumAssignmentStudent } from '../entities/curriculum-assignment-student.entity';
import {
  ContentStatus,
  CurriculumAssignmentStatus,
} from '../enums/learning.enums';
import { StudentExamAttemptsService } from './student-exam-attempts.service';

@Injectable()
export class StudentCurriculumsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly studentExamAttemptsService: StudentExamAttemptsService,
  ) {}

  async findAssignedCurriculums(
    user: RequestUser,
    query: StudentCurriculumQueryDto,
  ) {
    const student = await this.resolveStudent(user.id);
    const qb = this.dataSource
      .getRepository(CurriculumAssignmentStudent)
      .createQueryBuilder('assignmentStudent')
      .leftJoinAndSelect('assignmentStudent.assignment', 'assignment')
      .leftJoinAndSelect('assignment.curriculum', 'curriculum')
      .leftJoinAndSelect('assignment.class', 'class')
      .where('assignmentStudent.student_id = :studentId', {
        studentId: student.id,
      })
      .andWhere('assignmentStudent.is_active = true')
      .andWhere('assignment.is_active = true')
      .andWhere('assignment.status = :status', {
        status: CurriculumAssignmentStatus.ACTIVE,
      })
      .orderBy('assignmentStudent.createdAt', 'DESC');

    return paginate(qb, query);
  }

  async findAssignedCurriculum(user: RequestUser, assignmentStudentId: string) {
    const student = await this.resolveStudent(user.id);
    const row = await this.findOwnedAssignmentStudent(
      student.id,
      assignmentStudentId,
    );
    return { data: row };
  }

  async startExamAttempt(
    user: RequestUser,
    assignmentStudentId: string,
    examId: string,
  ) {
    const student = await this.resolveStudent(user.id);
    const row = await this.findOwnedAssignmentStudent(
      student.id,
      assignmentStudentId,
    );
    if (
      row.assignment.status !== CurriculumAssignmentStatus.ACTIVE ||
      !row.assignment.isActive
    ) {
      throw new ConflictException('Curriculum assignment khÃ´ng cÃ²n active');
    }

    const progress = row.examProgress?.find((item) => item.examId === examId);
    if (
      !progress ||
      !progress.exam?.isActive ||
      progress.exam.status !== ContentStatus.PUBLISHED
    ) {
      throw new NotFoundException(
        'KhÃ´ng tÃ¬m tháº¥y bÃ i thi published trong chÆ°Æ¡ng trÃ¬nh',
      );
    }

    return this.studentExamAttemptsService.startCurriculumAttemptForStudent(
      student,
      row,
      examId,
    );
  }

  private async resolveStudent(userId: string) {
    const student = await this.dataSource.getRepository(Student).findOne({
      where: { userId },
    });
    if (!student) throw new ForbiddenException('Cáº§n há»“ sÆ¡ há»c viÃªn');
    return student;
  }

  private async findOwnedAssignmentStudent(
    studentId: string,
    assignmentStudentId: string,
  ) {
    const row = await this.dataSource
      .getRepository(CurriculumAssignmentStudent)
      .findOne({
        where: {
          id: assignmentStudentId,
          studentId,
          isActive: true,
        },
        relations: {
          assignment: { curriculum: true, class: true },
          examProgress: { exam: true, curriculumExam: true },
        },
        order: {
          examProgress: { curriculumExam: { orderIndex: 'ASC' } },
        },
      });
    if (!row) {
      throw new NotFoundException(
        'KhÃ´ng tÃ¬m tháº¥y chÆ°Æ¡ng trÃ¬nh Ä‘Æ°á»£c giao',
      );
    }
    row.examProgress = (row.examProgress ?? []).filter(
      (progress) =>
        progress.exam?.isActive &&
        progress.exam.status === ContentStatus.PUBLISHED &&
        progress.curriculumExam?.isActive,
    );
    return row;
  }
}
