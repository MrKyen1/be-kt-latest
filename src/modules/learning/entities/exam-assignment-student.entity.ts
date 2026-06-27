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
import { ExamAssignmentStudentStatus } from '../enums/learning.enums';
import { ExamAssignment } from './exam-assignment.entity';
import { ExamAttempt } from './exam-attempt.entity';

@Entity('exam_assignment_students')
@Index(['assignmentId', 'studentId'], { unique: true })
@Index(['studentId', 'status'])
export class ExamAssignmentStudent extends BaseEntity {
  @Uuidv7PrimaryColumn()
  id!: string;

  @Column({ name: 'assignment_id', type: 'uuid' })
  assignmentId!: string;

  @ManyToOne(() => ExamAssignment, (assignment) => assignment.students, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'assignment_id' })
  assignment!: ExamAssignment;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => Student, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'student_id' })
  student!: Student;

  @Column({
    type: 'enum',
    enum: ExamAssignmentStudentStatus,
    enumName: 'exam_assignment_student_status_enum',
    default: ExamAssignmentStudentStatus.ASSIGNED,
  })
  status!: ExamAssignmentStudentStatus;

  @Column({ name: 'assigned_at', type: 'timestamptz', default: () => 'now()' })
  assignedAt!: Date;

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

  @Column({
    name: 'last_score',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  lastScore!: string | null;

  @Column({
    name: 'last_percentage',
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
  })
  lastPercentage!: string | null;

  @Column({ name: 'last_attempt_id', type: 'uuid', nullable: true })
  lastAttemptId!: string | null;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @OneToMany(() => ExamAttempt, (attempt) => attempt.assignmentStudent)
  attempts!: ExamAttempt[];
}
