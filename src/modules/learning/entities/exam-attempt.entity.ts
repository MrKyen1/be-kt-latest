import { Student } from 'src/modules/academic/entities/student.entity';
import { Uuidv7PrimaryColumn } from 'src/common/decorators/uuidv7.decorator';
import { BaseEntity } from 'src/common/entities/base.entity';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import {
  ExamAttemptGradingStatus,
  ExamAttemptStatus,
} from '../enums/learning.enums';
import { CurriculumAssignmentStudent } from './curriculum-assignment-student.entity';
import { ExamAssignmentStudent } from './exam-assignment-student.entity';
import { ExamAssignment } from './exam-assignment.entity';
import { ExamAttemptAnswer } from './exam-attempt-answer.entity';
import { Exam } from './exam.entity';

@Entity('exam_attempts')
@Index(['assignmentStudentId', 'attemptNumber'], {
  unique: true,
  where: 'assignment_student_id IS NOT NULL',
})
@Index(['curriculumAssignmentStudentId', 'examId', 'attemptNumber'], {
  unique: true,
  where: 'curriculum_assignment_student_id IS NOT NULL',
})
@Index(['studentId', 'examId'])
export class ExamAttempt extends BaseEntity {
  @Uuidv7PrimaryColumn()
  id!: string;

  @Column({ name: 'assignment_student_id', type: 'uuid', nullable: true })
  assignmentStudentId!: string | null;

  @ManyToOne(() => ExamAssignmentStudent, (student) => student.attempts, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({ name: 'assignment_student_id' })
  assignmentStudent!: ExamAssignmentStudent | null;

  @Column({
    name: 'curriculum_assignment_student_id',
    type: 'uuid',
    nullable: true,
  })
  curriculumAssignmentStudentId!: string | null;

  @ManyToOne(() => CurriculumAssignmentStudent, (student) => student.attempts, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({ name: 'curriculum_assignment_student_id' })
  curriculumAssignmentStudent!: CurriculumAssignmentStudent | null;

  @Column({ name: 'assignment_id', type: 'uuid', nullable: true })
  assignmentId!: string | null;

  @ManyToOne(() => ExamAssignment, (assignment) => assignment.attempts, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({ name: 'assignment_id' })
  assignment!: ExamAssignment | null;

  @Column({ name: 'exam_id', type: 'uuid' })
  examId!: string;

  @ManyToOne(() => Exam, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'exam_id' })
  exam!: Exam;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => Student, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'student_id' })
  student!: Student;

  @Column({ name: 'attempt_number', type: 'int' })
  attemptNumber!: number;

  @Column({
    type: 'enum',
    enum: ExamAttemptStatus,
    enumName: 'exam_attempt_status_enum',
    default: ExamAttemptStatus.IN_PROGRESS,
  })
  status!: ExamAttemptStatus;

  @Column({ name: 'started_at', type: 'timestamptz', default: () => 'now()' })
  startedAt!: Date;

  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })
  submittedAt!: Date | null;

  @Column({ name: 'duration_seconds', type: 'int', nullable: true })
  durationSeconds!: number | null;

  @Column({ name: 'time_limit_seconds_snapshot', type: 'int', nullable: true })
  timeLimitSecondsSnapshot!: number | null;

  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0 })
  score!: string;

  @Column({
    name: 'max_score',
    type: 'numeric',
    precision: 10,
    scale: 2,
    default: 0,
  })
  maxScore!: string;

  @Column({ type: 'numeric', precision: 5, scale: 2, default: 0 })
  percentage!: string;

  @Column({
    name: 'grading_status',
    type: 'enum',
    enum: ExamAttemptGradingStatus,
    enumName: 'exam_attempt_grading_status_enum',
    nullable: true,
  })
  gradingStatus!: ExamAttemptGradingStatus | null;

  @OneToMany(() => ExamAttemptAnswer, (answer) => answer.attempt)
  answers!: ExamAttemptAnswer[];
}
