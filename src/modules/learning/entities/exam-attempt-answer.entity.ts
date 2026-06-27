import { Uuidv7PrimaryColumn } from 'src/common/decorators/uuidv7.decorator';
import { BaseEntity } from 'src/common/entities/base.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { QuestionType } from '../enums/learning.enums';
import { ExamAttempt } from './exam-attempt.entity';
import { ExamQuestion } from './exam-question.entity';
import { Question } from './question.entity';

@Entity('exam_attempt_answers')
@Index(['attemptId', 'questionId'], { unique: true })
export class ExamAttemptAnswer extends BaseEntity {
  @Uuidv7PrimaryColumn()
  id!: string;

  @Column({ name: 'attempt_id', type: 'uuid' })
  attemptId!: string;

  @ManyToOne(() => ExamAttempt, (attempt) => attempt.answers, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'attempt_id' })
  attempt!: ExamAttempt;

  @Column({ name: 'exam_question_id', type: 'uuid' })
  examQuestionId!: string;

  @ManyToOne(() => ExamQuestion, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'exam_question_id' })
  examQuestion!: ExamQuestion;

  @Column({ name: 'question_id', type: 'uuid' })
  questionId!: string;

  @ManyToOne(() => Question, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'question_id' })
  question!: Question;

  @Column({
    name: 'question_type',
    type: 'enum',
    enum: QuestionType,
    enumName: 'questions_type_enum',
  })
  questionType!: QuestionType;

  @Column({ name: 'order_index', type: 'int' })
  orderIndex!: number;

  @Column({ type: 'jsonb', nullable: true })
  answer!: Record<string, unknown> | null;

  @Column({ name: 'correct_answer', type: 'jsonb' })
  correctAnswer!: Record<string, unknown>;

  @Column({ name: 'question_snapshot', type: 'jsonb' })
  questionSnapshot!: Record<string, unknown>;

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

  @Column({ name: 'is_correct', default: false })
  isCorrect!: boolean;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  feedback!: Record<string, unknown>;
}
