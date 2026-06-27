import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Student } from 'src/modules/academic/entities/student.entity';
import { paginate } from 'src/common/utils/pagination.util';
import { RequestUser } from 'src/common/types/request-user.type';
import { DataSource, EntityManager } from 'typeorm';
import {
  StudentAssignmentQueryDto,
  SubmitExamAttemptDto,
} from '../dto/student-exam-attempt.dto';
import { CurriculumAssignmentStudent } from '../entities/curriculum-assignment-student.entity';
import { ExamAssignmentStudent } from '../entities/exam-assignment-student.entity';
import { ExamAttemptAnswer } from '../entities/exam-attempt-answer.entity';
import { ExamAttempt } from '../entities/exam-attempt.entity';
import { ExamQuestion } from '../entities/exam-question.entity';
import { QuestionOption } from '../entities/question-option.entity';
import { Question } from '../entities/question.entity';
import { StudentCurriculumExamProgress } from '../entities/student-curriculum-exam-progress.entity';
import { StudentExamSummary } from '../entities/student-exam-summary.entity';
import {
  ExamAssignmentStatus,
  ExamAssignmentStudentStatus,
  ExamAttemptGradingStatus,
  ExamAttemptStatus,
  ContentStatus,
  CurriculumAssignmentStudentStatus,
  CurriculumExamProgressStatus,
  GradingMode,
  QuestionType,
} from '../enums/learning.enums';

interface AttemptSnapshot extends Record<string, unknown> {
  prompt: string;
  instruction: string | null;
  explanation: string | null;
  options?: Array<{
    id: string;
    label: string | null;
    content: string;
    orderIndex: number;
  }>;
  media?: unknown[];
  detail?: Record<string, unknown>;
  feedback?: Record<string, unknown>;
}

@Injectable()
export class StudentExamAttemptsService {
  constructor(private readonly dataSource: DataSource) {}

  async findAssignments(user: RequestUser, query: StudentAssignmentQueryDto) {
    const student = await this.resolveStudent(user.id);
    const qb = this.dataSource
      .getRepository(ExamAssignmentStudent)
      .createQueryBuilder('assignmentStudent')
      .leftJoinAndSelect('assignmentStudent.assignment', 'assignment')
      .leftJoinAndSelect('assignment.exam', 'exam')
      .leftJoinAndSelect('assignment.class', 'class')
      .where('assignmentStudent.student_id = :studentId', {
        studentId: student.id,
      })
      .andWhere('assignmentStudent.is_active = true')
      .andWhere('assignment.is_active = true')
      .orderBy('assignmentStudent.createdAt', 'DESC');

    return paginate(qb, query);
  }

  async findAssignment(user: RequestUser, assignmentId: string) {
    const student = await this.resolveStudent(user.id);
    const row = await this.findAssignmentStudent(student.id, assignmentId);
    const attempts = await this.dataSource.getRepository(ExamAttempt).find({
      where: { assignmentStudentId: row.id },
      order: { attemptNumber: 'DESC' },
    });

    return { data: { ...row, attempts } };
  }

  async listAttempts(user: RequestUser, assignmentId: string) {
    const student = await this.resolveStudent(user.id);
    const row = await this.findAssignmentStudent(student.id, assignmentId);
    const attempts = await this.dataSource.getRepository(ExamAttempt).find({
      where: { assignmentStudentId: row.id },
      relations: { answers: true },
      order: { attemptNumber: 'DESC', answers: { orderIndex: 'ASC' } },
    });
    return { data: attempts.map((attempt) => this.mapAttempt(attempt, true)) };
  }

  async startAttempt(user: RequestUser, assignmentId: string) {
    const student = await this.resolveStudent(user.id);
    const assignmentStudent = await this.findAssignmentStudent(
      student.id,
      assignmentId,
    );
    if (
      assignmentStudent.assignment.status !== ExamAssignmentStatus.ACTIVE ||
      !assignmentStudent.assignment.isActive
    ) {
      throw new ConflictException('Assignment không còn active');
    }

    return this.dataSource.transaction(async (manager) => {
      const attemptNumber = await manager.getRepository(ExamAttempt).count({
        where: { assignmentStudentId: assignmentStudent.id },
      });
      const examQuestions = await this.loadExamQuestions(
        manager,
        assignmentStudent.assignment.examId,
      );
      if (!examQuestions.length) {
        throw new ConflictException('Bài thi chưa có câu hỏi active');
      }

      const maxScore = examQuestions.reduce(
        (sum, item) => sum + Number(item.score),
        0,
      );
      const attempt = await manager.getRepository(ExamAttempt).save(
        manager.getRepository(ExamAttempt).create({
          assignmentStudentId: assignmentStudent.id,
          assignmentId,
          examId: assignmentStudent.assignment.examId,
          studentId: student.id,
          attemptNumber: attemptNumber + 1,
          timeLimitSecondsSnapshot:
            assignmentStudent.assignment.exam?.timeLimitSeconds ?? null,
          maxScore: maxScore.toFixed(2),
          score: '0',
          percentage: '0',
        }),
      );

      const answers = await manager.getRepository(ExamAttemptAnswer).save(
        examQuestions.map((examQuestion) => {
          const snapshot = this.buildQuestionSnapshot(examQuestion.question);
          return manager.getRepository(ExamAttemptAnswer).create({
            attemptId: attempt.id,
            examQuestionId: examQuestion.id,
            questionId: examQuestion.questionId,
            questionType: examQuestion.question.type,
            orderIndex: examQuestion.orderIndex,
            questionSnapshot: snapshot.snapshot,
            correctAnswer: snapshot.correctAnswer,
            feedback: snapshot.feedback,
            maxScore: Number(examQuestion.score).toFixed(2),
          });
        }),
      );

      assignmentStudent.status = ExamAssignmentStudentStatus.IN_PROGRESS;
      await manager
        .getRepository(ExamAssignmentStudent)
        .save(assignmentStudent);

      attempt.answers = answers;
      return { data: this.mapAttempt(attempt, false) };
    });
  }

  async startCurriculumAttemptForStudent(
    student: Student,
    assignmentStudent: CurriculumAssignmentStudent,
    examId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const progress = await manager
        .getRepository(StudentCurriculumExamProgress)
        .findOne({
          where: {
            assignmentStudentId: assignmentStudent.id,
            examId,
          },
        });
      if (!progress) {
        throw new NotFoundException(
          'KhÃ´ng tÃ¬m tháº¥y bÃ i thi trong chÆ°Æ¡ng trÃ¬nh há»c',
        );
      }

      const attemptNumber = await manager.getRepository(ExamAttempt).count({
        where: {
          curriculumAssignmentStudentId: assignmentStudent.id,
          examId,
        },
      });
      const examQuestions = await this.loadExamQuestions(manager, examId);
      if (!examQuestions.length) {
        throw new ConflictException('BÃ i thi chÆ°a cÃ³ cÃ¢u há»i active');
      }

      const maxScore = examQuestions.reduce(
        (sum, item) => sum + Number(item.score),
        0,
      );
      const attempt = await manager.getRepository(ExamAttempt).save(
        manager.getRepository(ExamAttempt).create({
          assignmentStudentId: null,
          curriculumAssignmentStudentId: assignmentStudent.id,
          assignmentId: null,
          examId,
          studentId: student.id,
          attemptNumber: attemptNumber + 1,
          timeLimitSecondsSnapshot:
            examQuestions[0]?.exam?.timeLimitSeconds ?? null,
          maxScore: maxScore.toFixed(2),
          score: '0',
          percentage: '0',
        }),
      );

      const answers = await manager.getRepository(ExamAttemptAnswer).save(
        examQuestions.map((examQuestion) => {
          const snapshot = this.buildQuestionSnapshot(examQuestion.question);
          return manager.getRepository(ExamAttemptAnswer).create({
            attemptId: attempt.id,
            examQuestionId: examQuestion.id,
            questionId: examQuestion.questionId,
            questionType: examQuestion.question.type,
            orderIndex: examQuestion.orderIndex,
            questionSnapshot: snapshot.snapshot,
            correctAnswer: snapshot.correctAnswer,
            feedback: snapshot.feedback,
            maxScore: Number(examQuestion.score).toFixed(2),
          });
        }),
      );

      if (
        assignmentStudent.status === CurriculumAssignmentStudentStatus.ASSIGNED
      ) {
        assignmentStudent.status =
          CurriculumAssignmentStudentStatus.IN_PROGRESS;
        await manager
          .getRepository(CurriculumAssignmentStudent)
          .save(assignmentStudent);
      }
      if (progress.status === CurriculumExamProgressStatus.AVAILABLE) {
        progress.status = CurriculumExamProgressStatus.IN_PROGRESS;
        await manager
          .getRepository(StudentCurriculumExamProgress)
          .save(progress);
      }

      attempt.answers = answers;
      return { data: this.mapAttempt(attempt, false) };
    });
  }

  async findAttempt(user: RequestUser, attemptId: string) {
    const student = await this.resolveStudent(user.id);
    const attempt = await this.loadOwnedAttempt(student.id, attemptId);
    return {
      data: this.mapAttempt(
        attempt,
        attempt.status === ExamAttemptStatus.SUBMITTED,
      ),
    };
  }

  async submitAttempt(
    user: RequestUser,
    attemptId: string,
    dto: SubmitExamAttemptDto,
  ) {
    const student = await this.resolveStudent(user.id);
    const attempt = await this.loadOwnedAttempt(student.id, attemptId);
    if (attempt.status !== ExamAttemptStatus.IN_PROGRESS) {
      throw new ConflictException('Attempt đã được nộp');
    }

    const answerMap = new Map(
      dto.answers.map((item) => [item.questionId, item.answer]),
    );

    return this.dataSource.transaction(async (manager) => {
      const attemptRepo = manager.getRepository(ExamAttempt);
      const answerRepo = manager.getRepository(ExamAttemptAnswer);
      const managedAttempt = await attemptRepo.findOneOrFail({
        where: { id: attempt.id },
        relations: { answers: true, assignmentStudent: true },
      });

      let totalScore = 0;
      let maxScore = 0;
      for (const row of managedAttempt.answers) {
        const submittedAnswer = answerMap.get(row.questionId) ?? null;
        const grade = this.gradeAnswer(row, submittedAnswer);
        row.answer = submittedAnswer;
        row.isCorrect = grade.isCorrect;
        row.score = grade.score.toFixed(2);
        totalScore += grade.score;
        maxScore += Number(row.maxScore);
        await answerRepo.save(row);
      }

      const now = new Date();
      managedAttempt.score = totalScore.toFixed(2);
      managedAttempt.maxScore = maxScore.toFixed(2);
      managedAttempt.percentage = maxScore
        ? ((totalScore / maxScore) * 100).toFixed(2)
        : '0';
      managedAttempt.status = ExamAttemptStatus.SUBMITTED;
      managedAttempt.gradingStatus = ExamAttemptGradingStatus.AUTO_GRADED;
      managedAttempt.submittedAt = now;
      managedAttempt.durationSeconds = Math.max(
        0,
        Math.floor((now.getTime() - managedAttempt.startedAt.getTime()) / 1000),
      );
      await attemptRepo.save(managedAttempt);

      await this.updateSummaries(manager, managedAttempt);

      return {
        data: this.mapAttempt(
          await this.loadAttemptInTransaction(manager, managedAttempt.id),
          true,
        ),
      };
    });
  }

  private async resolveStudent(userId: string) {
    const student = await this.dataSource.getRepository(Student).findOne({
      where: { userId },
    });
    if (!student) throw new ForbiddenException('Cần hồ sơ học viên');
    return student;
  }

  private async findAssignmentStudent(studentId: string, assignmentId: string) {
    const row = await this.dataSource
      .getRepository(ExamAssignmentStudent)
      .findOne({
        where: { studentId, assignmentId, isActive: true },
        relations: {
          assignment: { exam: true, class: true, teacher: { user: true } },
        },
      });
    if (!row) throw new NotFoundException('Không tìm thấy assignment');
    return row;
  }

  private async loadOwnedAttempt(studentId: string, attemptId: string) {
    const attempt = await this.dataSource.getRepository(ExamAttempt).findOne({
      where: { id: attemptId, studentId },
      relations: {
        assignment: { exam: true, class: true },
        assignmentStudent: true,
        curriculumAssignmentStudent: {
          assignment: { curriculum: true, class: true },
        },
        answers: true,
      },
      order: { answers: { orderIndex: 'ASC' } },
    });
    if (!attempt) throw new NotFoundException('Không tìm thấy attempt');
    return attempt;
  }

  private async loadAttemptInTransaction(manager: EntityManager, id: string) {
    const attempt = await manager.getRepository(ExamAttempt).findOne({
      where: { id },
      relations: {
        answers: true,
        assignment: { exam: true, class: true },
        curriculumAssignmentStudent: {
          assignment: { curriculum: true, class: true },
        },
      },
      order: { answers: { orderIndex: 'ASC' } },
    });
    if (!attempt) throw new NotFoundException('Không tìm thấy attempt');
    return attempt;
  }

  private async loadExamQuestions(manager: EntityManager, examId: string) {
    const rows = await manager.getRepository(ExamQuestion).find({
      where: { examId, isActive: true },
      relations: {
        exam: true,
        question: {
          options: true,
          media: { media: true },
          wordOrderingDetail: true,
          readingComprehensionDetail: { passage: true },
          sentenceRewriteDetail: true,
          hintRewriteDetail: true,
          errorCorrectionDetail: true,
          matchingDetail: true,
          matchingPairs: { leftMedia: true, rightMedia: true },
        },
      },
      order: { orderIndex: 'ASC' },
    });
    for (const row of rows) {
      row.question.options = (row.question.options ?? []).sort(
        (left, right) => left.orderIndex - right.orderIndex,
      );
      row.question.matchingPairs = (row.question.matchingPairs ?? []).sort(
        (left, right) => left.orderIndex - right.orderIndex,
      );
    }
    return rows.filter(
      (row) =>
        row.question?.isActive &&
        row.question.status === ContentStatus.PUBLISHED,
    );
  }

  private buildQuestionSnapshot(question: Question) {
    const base: AttemptSnapshot = {
      prompt: question.prompt,
      instruction: question.instruction,
      explanation: question.explanation,
      media: question.media?.map((item) => ({
        id: item.id,
        role: item.role,
        orderIndex: item.orderIndex,
        media: item.media,
      })),
      detail: {},
      feedback: { explanation: question.explanation },
    };

    if (this.isChoiceType(question.type)) {
      base.options = question.options?.map((option) => this.safeOption(option));
      return {
        snapshot: base,
        correctAnswer: {
          selectedOptionIds:
            question.options
              ?.filter((option) => option.isCorrect)
              .map((option) => option.id) ?? [],
        },
        feedback: {
          explanation: question.explanation,
          optionExplanations:
            question.options?.map((option) => ({
              optionId: option.id,
              explanation: option.explanation,
            })) ?? [],
        },
      };
    }

    switch (question.type) {
      case QuestionType.WORD_ORDERING:
        base.detail = {
          tokens: this.maybeShuffle(
            question.wordOrderingDetail?.correctTokens?.map((token) => token) ??
              [],
            true,
          ),
        };
        return {
          snapshot: base,
          correctAnswer: {
            tokens: question.wordOrderingDetail?.correctTokens ?? [],
            caseSensitive: question.wordOrderingDetail?.caseSensitive ?? false,
            allowPunctuationVariants:
              question.wordOrderingDetail?.allowPunctuationVariants ?? true,
          },
          feedback: base.feedback,
        };
      case QuestionType.SENTENCE_REWRITE:
        base.detail = {
          sourceSentence: question.sentenceRewriteDetail?.sourceSentence,
        };
        return {
          snapshot: base,
          correctAnswer: {
            acceptedAnswers:
              question.sentenceRewriteDetail?.acceptedAnswers ?? [],
            gradingMode:
              question.sentenceRewriteDetail?.gradingMode ??
              GradingMode.NORMALIZED,
          },
          feedback: base.feedback,
        };
      case QuestionType.HINT_REWRITE:
        base.detail = {
          sourceSentence: question.hintRewriteDetail?.sourceSentence,
          hintWord: question.hintRewriteDetail?.hintWord,
        };
        return {
          snapshot: base,
          correctAnswer: {
            acceptedAnswers: question.hintRewriteDetail?.acceptedAnswers ?? [],
            hintWord: question.hintRewriteDetail?.hintWord,
            mustUseHint: question.hintRewriteDetail?.mustUseHint ?? true,
            gradingMode:
              question.hintRewriteDetail?.gradingMode ?? GradingMode.NORMALIZED,
          },
          feedback: base.feedback,
        };
      case QuestionType.ERROR_CORRECTION:
        base.detail = {
          incorrectSentence: question.errorCorrectionDetail?.incorrectSentence,
          errorSpans: question.errorCorrectionDetail?.errorSpans ?? [],
        };
        return {
          snapshot: base,
          correctAnswer: {
            correctedSentence: question.errorCorrectionDetail?.correctSentence,
          },
          feedback: base.feedback,
        };
      case QuestionType.MATCHING:
        return this.buildMatchingSnapshot(question, base);
      default:
        return { snapshot: base, correctAnswer: {}, feedback: base.feedback };
    }
  }

  private buildMatchingSnapshot(question: Question, base: AttemptSnapshot) {
    const pairs =
      question.matchingPairs?.map((pair) => ({
        leftItemId: randomUUID(),
        rightItemId: randomUUID(),
        leftText: pair.leftText,
        rightText: pair.rightText,
        leftMedia: pair.leftMedia,
        rightMedia: pair.rightMedia,
        orderIndex: pair.orderIndex,
      })) ?? [];
    const leftItems = pairs.map((pair) => ({
      id: pair.leftItemId,
      text: pair.leftText,
      media: pair.leftMedia,
      orderIndex: pair.orderIndex,
    }));
    const rightItems = pairs.map((pair) => ({
      id: pair.rightItemId,
      text: pair.rightText,
      media: pair.rightMedia,
      orderIndex: pair.orderIndex,
    }));
    base.detail = {
      leftItems: this.maybeShuffle(
        leftItems,
        question.matchingDetail?.shuffleLeft,
      ),
      rightItems: this.maybeShuffle(
        rightItems,
        question.matchingDetail?.shuffleRight,
      ),
    };
    return {
      snapshot: base,
      correctAnswer: {
        pairs: pairs.map((pair) => ({
          leftItemId: pair.leftItemId,
          rightItemId: pair.rightItemId,
        })),
      },
      feedback: base.feedback,
    };
  }

  private gradeAnswer(
    row: ExamAttemptAnswer,
    submittedAnswer: Record<string, unknown> | null,
  ) {
    const maxScore = Number(row.maxScore);
    const isCorrect = this.isAnswerCorrect(row, submittedAnswer);
    return { isCorrect, score: isCorrect ? maxScore : 0 };
  }

  private isAnswerCorrect(
    row: ExamAttemptAnswer,
    answer: Record<string, unknown> | null,
  ) {
    if (!answer) return false;
    const correct = row.correctAnswer;
    switch (row.questionType) {
      case QuestionType.MULTIPLE_CHOICE:
      case QuestionType.AUDIO_CHOICE:
      case QuestionType.IMAGE_CHOICE:
      case QuestionType.READING_COMPREHENSION:
        return this.sameStringSet(
          this.stringArray(answer.selectedOptionIds),
          this.stringArray(correct.selectedOptionIds),
        );
      case QuestionType.WORD_ORDERING:
        return this.compareTokenAnswer(answer, correct);
      case QuestionType.SENTENCE_REWRITE:
        return this.compareAcceptedText(answer.text, correct);
      case QuestionType.HINT_REWRITE:
        return this.compareHintText(answer.text, correct);
      case QuestionType.ERROR_CORRECTION:
        return (
          this.normalize(answer.correctedSentence) ===
          this.normalize(correct.correctedSentence)
        );
      case QuestionType.MATCHING:
        return this.compareMatching(answer, correct);
      default:
        return false;
    }
  }

  private async updateSummaries(manager: EntityManager, attempt: ExamAttempt) {
    const attemptRepo = manager.getRepository(ExamAttempt);
    const summaryRepo = manager.getRepository(StudentExamSummary);

    if (attempt.assignmentStudentId) {
      await this.updateAssignmentSummary(manager, attempt);
    }
    if (attempt.curriculumAssignmentStudentId) {
      await this.updateCurriculumProgress(manager, attempt);
    }

    const allExamSubmitted = await attemptRepo.find({
      where: {
        studentId: attempt.studentId,
        examId: attempt.examId,
        status: ExamAttemptStatus.SUBMITTED,
      },
      order: { submittedAt: 'DESC' },
    });
    const examBest = allExamSubmitted.reduce((current, item) =>
      Number(item.percentage) > Number(current.percentage) ? item : current,
    );

    let summary = await summaryRepo.findOne({
      where: { studentId: attempt.studentId, examId: attempt.examId },
    });
    summary = summaryRepo.create({
      ...summary,
      studentId: attempt.studentId,
      examId: attempt.examId,
      attemptsCount: allExamSubmitted.length,
      bestScore: examBest.score,
      bestPercentage: examBest.percentage,
      lastScore: attempt.score,
      lastPercentage: attempt.percentage,
      lastAttemptId: attempt.id,
      lastSubmittedAt: attempt.submittedAt,
    });
    await summaryRepo.save(summary);
  }

  private async updateAssignmentSummary(
    manager: EntityManager,
    attempt: ExamAttempt,
  ) {
    const attemptRepo = manager.getRepository(ExamAttempt);
    const assignmentStudentRepo = manager.getRepository(ExamAssignmentStudent);
    const submitted = await attemptRepo.find({
      where: {
        assignmentStudentId: attempt.assignmentStudentId!,
        status: ExamAttemptStatus.SUBMITTED,
      },
      order: { submittedAt: 'DESC' },
    });
    const best = submitted.reduce((current, item) =>
      Number(item.percentage) > Number(current.percentage) ? item : current,
    );

    const assignmentStudent = await assignmentStudentRepo.findOneOrFail({
      where: { id: attempt.assignmentStudentId! },
    });
    assignmentStudent.status = ExamAssignmentStudentStatus.COMPLETED;
    assignmentStudent.attemptsCount = submitted.length;
    assignmentStudent.bestScore = best.score;
    assignmentStudent.bestPercentage = best.percentage;
    assignmentStudent.lastScore = attempt.score;
    assignmentStudent.lastPercentage = attempt.percentage;
    assignmentStudent.lastAttemptId = attempt.id;
    assignmentStudent.completedAt = attempt.submittedAt;
    await assignmentStudentRepo.save(assignmentStudent);
  }

  private async updateCurriculumProgress(
    manager: EntityManager,
    attempt: ExamAttempt,
  ) {
    const attemptRepo = manager.getRepository(ExamAttempt);
    const progressRepo = manager.getRepository(StudentCurriculumExamProgress);
    const assignmentStudentRepo = manager.getRepository(
      CurriculumAssignmentStudent,
    );

    const progress = await progressRepo.findOneOrFail({
      where: {
        assignmentStudentId: attempt.curriculumAssignmentStudentId!,
        examId: attempt.examId,
      },
      relations: { curriculumExam: true },
    });
    const submitted = await attemptRepo.find({
      where: {
        curriculumAssignmentStudentId: attempt.curriculumAssignmentStudentId!,
        examId: attempt.examId,
        status: ExamAttemptStatus.SUBMITTED,
      },
      order: { submittedAt: 'DESC' },
    });
    const best = submitted.reduce((current, item) =>
      Number(item.percentage) > Number(current.percentage) ? item : current,
    );

    progress.status = CurriculumExamProgressStatus.COMPLETED;
    progress.attemptsCount = submitted.length;
    progress.bestScore = best.score;
    progress.bestPercentage = best.percentage;
    progress.lastAttemptId = attempt.id;
    progress.completedAt = progress.completedAt ?? attempt.submittedAt;
    await progressRepo.save(progress);

    const rows = await progressRepo.find({
      where: { assignmentStudentId: attempt.curriculumAssignmentStudentId! },
      relations: { curriculumExam: true },
    });
    const required = rows.filter((row) => row.curriculumExam?.isRequired);
    const completedRequired = required.filter(
      (row) => row.status === CurriculumExamProgressStatus.COMPLETED,
    );

    const assignmentStudent = await assignmentStudentRepo.findOneOrFail({
      where: { id: attempt.curriculumAssignmentStudentId! },
    });
    assignmentStudent.completedExamsCount = completedRequired.length;
    assignmentStudent.totalRequiredExamsCount = required.length;
    assignmentStudent.progressPercentage = required.length
      ? ((completedRequired.length / required.length) * 100).toFixed(2)
      : '100.00';
    if (required.length === completedRequired.length) {
      assignmentStudent.status = CurriculumAssignmentStudentStatus.COMPLETED;
      assignmentStudent.completedAt =
        assignmentStudent.completedAt ?? attempt.submittedAt;
    } else if (
      assignmentStudent.status === CurriculumAssignmentStudentStatus.ASSIGNED
    ) {
      assignmentStudent.status = CurriculumAssignmentStudentStatus.IN_PROGRESS;
    }
    await assignmentStudentRepo.save(assignmentStudent);
  }

  private mapAttempt(attempt: ExamAttempt, includeReview: boolean) {
    return {
      id: attempt.id,
      assignmentId: attempt.assignmentId,
      curriculumAssignmentStudentId: attempt.curriculumAssignmentStudentId,
      examId: attempt.examId,
      studentId: attempt.studentId,
      attemptNumber: attempt.attemptNumber,
      status: attempt.status,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
      durationSeconds: attempt.durationSeconds,
      timeLimitSecondsSnapshot: attempt.timeLimitSecondsSnapshot,
      score: attempt.score,
      maxScore: attempt.maxScore,
      percentage: attempt.percentage,
      gradingStatus: attempt.gradingStatus,
      answers:
        attempt.answers?.map((answer) => ({
          id: answer.id,
          questionId: answer.questionId,
          questionType: answer.questionType,
          orderIndex: answer.orderIndex,
          question: this.publicSnapshot(answer.questionSnapshot, includeReview),
          answer: includeReview ? answer.answer : undefined,
          correctAnswer: includeReview ? answer.correctAnswer : undefined,
          score: includeReview ? answer.score : undefined,
          maxScore: answer.maxScore,
          isCorrect: includeReview ? answer.isCorrect : undefined,
          feedback: includeReview ? answer.feedback : undefined,
        })) ?? [],
    };
  }

  private publicSnapshot(
    snapshot: Record<string, unknown>,
    includeReview: boolean,
  ) {
    if (includeReview) return snapshot;
    const safe = { ...snapshot };
    delete safe.explanation;
    delete safe.feedback;
    return safe;
  }

  private safeOption(option: QuestionOption) {
    return {
      id: option.id,
      label: option.label,
      content: option.content,
      orderIndex: option.orderIndex,
    };
  }

  private isChoiceType(type: QuestionType) {
    return [
      QuestionType.MULTIPLE_CHOICE,
      QuestionType.AUDIO_CHOICE,
      QuestionType.IMAGE_CHOICE,
      QuestionType.READING_COMPREHENSION,
    ].includes(type);
  }

  private sameStringSet(left: string[], right: string[]) {
    return (
      left.length === right.length &&
      left.every((value) => right.includes(value))
    );
  }

  private compareTokenAnswer(
    answer: Record<string, unknown>,
    correct: Record<string, unknown>,
  ) {
    const submitted = this.stringArray(answer.tokens);
    const expected = this.stringArray(correct.tokens);
    if (submitted.length !== expected.length) return false;
    return submitted.every((token, index) => {
      const left = this.normalizeToken(
        token,
        Boolean(correct.caseSensitive),
        Boolean(correct.allowPunctuationVariants),
      );
      const right = this.normalizeToken(
        expected[index],
        Boolean(correct.caseSensitive),
        Boolean(correct.allowPunctuationVariants),
      );
      return left === right;
    });
  }

  private compareAcceptedText(text: unknown, correct: Record<string, unknown>) {
    const submitted = this.textValue(text);
    const accepted = this.stringArray(correct.acceptedAnswers);
    const exact = correct.gradingMode === GradingMode.EXACT;
    return accepted.some((item) =>
      exact
        ? submitted === item
        : this.normalize(submitted) === this.normalize(item),
    );
  }

  private compareHintText(text: unknown, correct: Record<string, unknown>) {
    const submitted = this.textValue(text);
    if (
      correct.mustUseHint !== false &&
      !this.normalize(submitted).includes(this.normalize(correct.hintWord))
    ) {
      return false;
    }
    return this.compareAcceptedText(submitted, correct);
  }

  private compareMatching(
    answer: Record<string, unknown>,
    correct: Record<string, unknown>,
  ) {
    const submitted = Array.isArray(answer.pairs) ? answer.pairs : [];
    const expected = Array.isArray(correct.pairs) ? correct.pairs : [];
    if (submitted.length !== expected.length) return false;
    const submittedMap = new Map(
      submitted.map((item) => [
        String((item as Record<string, unknown>).leftItemId),
        String((item as Record<string, unknown>).rightItemId),
      ]),
    );
    return expected.every((item) => {
      const pair = item as Record<string, unknown>;
      return (
        submittedMap.get(String(pair.leftItemId)) === String(pair.rightItemId)
      );
    });
  }

  private normalize(value: unknown) {
    return this.textValue(value)
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, '')
      .replace(/\s+/g, ' ');
  }

  private textValue(value: unknown) {
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }
    return '';
  }

  private normalizeToken(
    value: string,
    caseSensitive: boolean,
    allowPunctuationVariants: boolean,
  ) {
    let result = value.trim();
    if (!caseSensitive) result = result.toLowerCase();
    if (allowPunctuationVariants) {
      result = result.replace(/[^\p{L}\p{N}]/gu, '');
    }
    return result;
  }

  private stringArray(value: unknown) {
    return Array.isArray(value) ? value.map((item) => String(item)) : [];
  }

  private maybeShuffle<T>(items: T[], shouldShuffle = true) {
    if (!shouldShuffle) return items;
    return [...items].sort(() => Math.random() - 0.5);
  }
}
