import { Student } from 'src/modules/academic/entities/student.entity';
import { Uuidv7PrimaryColumn } from 'src/common/decorators/uuidv7.decorator';
import { BaseEntity } from 'src/common/entities/base.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { ExamAttempt } from './exam-attempt.entity';
import { Exam } from './exam.entity';

@Entity('student_exam_summaries')
@Index(['studentId', 'examId'], { unique: true })
export class StudentExamSummary extends BaseEntity {
  @Uuidv7PrimaryColumn()
  id!: string;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => Student, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: Student;

  @Column({ name: 'exam_id', type: 'uuid' })
  examId!: string;

  @ManyToOne(() => Exam, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'exam_id' })
  exam!: Exam;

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

  @ManyToOne(() => ExamAttempt, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'last_attempt_id' })
  lastAttempt?: ExamAttempt | null;

  @Column({ name: 'last_submitted_at', type: 'timestamptz', nullable: true })
  lastSubmittedAt!: Date | null;
}
