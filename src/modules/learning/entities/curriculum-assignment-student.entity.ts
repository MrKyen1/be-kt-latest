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
import { CurriculumAssignmentStudentStatus } from '../enums/learning.enums';
import { CurriculumAssignment } from './curriculum-assignment.entity';
import { Curriculum } from './curriculum.entity';
import { ExamAttempt } from './exam-attempt.entity';
import { StudentCurriculumExamProgress } from './student-curriculum-exam-progress.entity';

@Entity('curriculum_assignment_students')
@Index(['assignmentId', 'studentId'], { unique: true })
@Index(['studentId', 'status'])
@Index(
  'uq_curriculum_assignment_students_active_student_curriculum',
  ['studentId', 'curriculumId'],
  {
    unique: true,
    where: 'is_active = true',
  },
)
export class CurriculumAssignmentStudent extends BaseEntity {
  @Uuidv7PrimaryColumn()
  id!: string;

  @Column({ name: 'assignment_id', type: 'uuid' })
  assignmentId!: string;

  @ManyToOne(() => CurriculumAssignment, (assignment) => assignment.students, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'assignment_id' })
  assignment!: CurriculumAssignment;

  @Column({ name: 'curriculum_id', type: 'uuid' })
  curriculumId!: string;

  @ManyToOne(() => Curriculum, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'curriculum_id' })
  curriculum!: Curriculum;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => Student, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'student_id' })
  student!: Student;

  @Column({
    type: 'enum',
    enum: CurriculumAssignmentStudentStatus,
    enumName: 'curriculum_assignment_student_status_enum',
    default: CurriculumAssignmentStudentStatus.ASSIGNED,
  })
  status!: CurriculumAssignmentStudentStatus;

  @Column({ name: 'assigned_at', type: 'timestamptz', default: () => 'now()' })
  assignedAt!: Date;

  @Column({
    name: 'progress_percentage',
    type: 'numeric',
    precision: 5,
    scale: 2,
    default: 0,
  })
  progressPercentage!: string;

  @Column({ name: 'completed_exams_count', type: 'int', default: 0 })
  completedExamsCount!: number;

  @Column({ name: 'total_required_exams_count', type: 'int', default: 0 })
  totalRequiredExamsCount!: number;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @OneToMany(
    () => StudentCurriculumExamProgress,
    (progress) => progress.assignmentStudent,
  )
  examProgress!: StudentCurriculumExamProgress[];

  @OneToMany(
    () => ExamAttempt,
    (attempt) => attempt.curriculumAssignmentStudent,
  )
  attempts!: ExamAttempt[];
}
