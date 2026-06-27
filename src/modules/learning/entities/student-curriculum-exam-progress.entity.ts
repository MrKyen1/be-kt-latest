import { Student } from 'src/modules/academic/entities/student.entity';
import { Uuidv7PrimaryColumn } from 'src/common/decorators/uuidv7.decorator';
import { BaseEntity } from 'src/common/entities/base.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { CurriculumExamProgressStatus } from '../enums/learning.enums';
import { CurriculumAssignmentStudent } from './curriculum-assignment-student.entity';
import { CurriculumExam } from './curriculum-exam.entity';
import { Curriculum } from './curriculum.entity';
import { ExamAttempt } from './exam-attempt.entity';
import { Exam } from './exam.entity';

@Entity('student_curriculum_exam_progress')
@Index(['assignmentStudentId', 'examId'], { unique: true })
@Index(['studentId', 'curriculumId'])
export class StudentCurriculumExamProgress extends BaseEntity {
  @Uuidv7PrimaryColumn()
  id!: string;

  @Column({ name: 'assignment_student_id', type: 'uuid' })
  assignmentStudentId!: string;

  @ManyToOne(
    () => CurriculumAssignmentStudent,
    (student) => student.examProgress,
    {
      onDelete: 'CASCADE',
    },
  )
  @JoinColumn({ name: 'assignment_student_id' })
  assignmentStudent!: CurriculumAssignmentStudent;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => Student, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'student_id' })
  student!: Student;

  @Column({ name: 'curriculum_id', type: 'uuid' })
  curriculumId!: string;

  @ManyToOne(() => Curriculum, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'curriculum_id' })
  curriculum!: Curriculum;

  @Column({ name: 'exam_id', type: 'uuid' })
  examId!: string;

  @ManyToOne(() => Exam, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'exam_id' })
  exam!: Exam;

  @Column({ name: 'curriculum_exam_id', type: 'uuid' })
  curriculumExamId!: string;

  @ManyToOne(() => CurriculumExam, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'curriculum_exam_id' })
  curriculumExam!: CurriculumExam;

  @Column({
    type: 'enum',
    enum: CurriculumExamProgressStatus,
    enumName: 'curriculum_exam_progress_status_enum',
    default: CurriculumExamProgressStatus.AVAILABLE,
  })
  status!: CurriculumExamProgressStatus;

  @Column({ name: 'attempts_count', type: 'int', default: 0 })
  attemptsCount!: number;

  @Column({
    name: 'best_score',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  bestScore!: string | null;

  @Column({
    name: 'best_percentage',
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
  })
  bestPercentage!: string | null;

  @Column({ name: 'last_attempt_id', type: 'uuid', nullable: true })
  lastAttemptId!: string | null;

  @ManyToOne(() => ExamAttempt, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'last_attempt_id' })
  lastAttempt?: ExamAttempt | null;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;
}
