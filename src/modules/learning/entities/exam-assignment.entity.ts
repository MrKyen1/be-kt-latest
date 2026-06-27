import { Class } from 'src/modules/academic/entities/class.entity';
import { Teacher } from 'src/modules/academic/entities/teacher.entity';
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
import { ExamAssignmentStatus } from '../enums/learning.enums';
import { ExamAssignmentStudent } from './exam-assignment-student.entity';
import { ExamAttempt } from './exam-attempt.entity';
import { Exam } from './exam.entity';

@Entity('exam_assignments')
@Index(['teacherId', 'classId'])
@Index(['examId'])
export class ExamAssignment extends BaseEntity {
  @Uuidv7PrimaryColumn()
  id!: string;

  @Column({ name: 'exam_id', type: 'uuid' })
  examId!: string;

  @ManyToOne(() => Exam, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'exam_id' })
  exam!: Exam;

  @Column({ name: 'teacher_id', type: 'uuid' })
  teacherId!: string;

  @ManyToOne(() => Teacher, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'teacher_id' })
  teacher!: Teacher;

  @Column({ name: 'class_id', type: 'uuid' })
  classId!: string;

  @ManyToOne(() => Class, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'class_id' })
  class!: Class;

  @Column({ type: 'varchar', nullable: true })
  title!: string | null;

  @Column({ type: 'text', nullable: true })
  instructions!: string | null;

  @Column({
    type: 'enum',
    enum: ExamAssignmentStatus,
    enumName: 'exam_assignment_status_enum',
    default: ExamAssignmentStatus.ACTIVE,
  })
  status!: ExamAssignmentStatus;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @OneToMany(() => ExamAssignmentStudent, (student) => student.assignment)
  students!: ExamAssignmentStudent[];

  @OneToMany(() => ExamAttempt, (attempt) => attempt.assignment)
  attempts!: ExamAttempt[];
}
