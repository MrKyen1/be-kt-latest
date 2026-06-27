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
import { CurriculumAssignmentStatus } from '../enums/learning.enums';
import { CurriculumAssignmentStudent } from './curriculum-assignment-student.entity';
import { Curriculum } from './curriculum.entity';

@Entity('curriculum_assignments')
@Index(['teacherId', 'classId'])
@Index(['curriculumId'])
export class CurriculumAssignment extends BaseEntity {
  @Uuidv7PrimaryColumn()
  id!: string;

  @Column({ name: 'curriculum_id', type: 'uuid' })
  curriculumId!: string;

  @ManyToOne(() => Curriculum, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'curriculum_id' })
  curriculum!: Curriculum;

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
    enum: CurriculumAssignmentStatus,
    enumName: 'curriculum_assignment_status_enum',
    default: CurriculumAssignmentStatus.ACTIVE,
  })
  status!: CurriculumAssignmentStatus;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @OneToMany(() => CurriculumAssignmentStudent, (student) => student.assignment)
  students!: CurriculumAssignmentStudent[];
}
