import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
// import { Permissions } from 'src/common/decorators/permissions.decorator';
import { type RequestUser } from 'src/common/types/request-user.type';
import { StudentCurriculumQueryDto } from '../dto/student-curriculum.dto';
import {
  StudentAssignmentQueryDto,
  SubmitExamAttemptDto,
} from '../dto/student-exam-attempt.dto';
import { StudentCurriculumsService } from '../services/student-curriculums.service';
import { StudentExamAttemptsService } from '../services/student-exam-attempts.service';

@ApiBearerAuth()
@ApiTags('Learning - Student')
// @Permissions('learning.attempt')
@Controller('learning/student')
export class StudentLearningController {
  constructor(
    private readonly studentExamAttemptsService: StudentExamAttemptsService,
    private readonly studentCurriculumsService: StudentCurriculumsService,
  ) {}

  @Get('curriculums')
  findAssignedCurriculums(
    @CurrentUser() user: RequestUser,
    @Query() query: StudentCurriculumQueryDto,
  ) {
    return this.studentCurriculumsService.findAssignedCurriculums(user, query);
  }

  @Get('curriculums/:assignmentStudentId')
  findAssignedCurriculum(
    @CurrentUser() user: RequestUser,
    @Param('assignmentStudentId') assignmentStudentId: string,
  ) {
    return this.studentCurriculumsService.findAssignedCurriculum(
      user,
      assignmentStudentId,
    );
  }

  @Post('curriculums/:assignmentStudentId/exams/:examId/attempts')
  startCurriculumExamAttempt(
    @CurrentUser() user: RequestUser,
    @Param('assignmentStudentId') assignmentStudentId: string,
    @Param('examId') examId: string,
  ) {
    return this.studentCurriculumsService.startExamAttempt(
      user,
      assignmentStudentId,
      examId,
    );
  }

  @Get('exam-assignments')
  findAssignments(
    @CurrentUser() user: RequestUser,
    @Query() query: StudentAssignmentQueryDto,
  ) {
    return this.studentExamAttemptsService.findAssignments(user, query);
  }

  @Get('exam-assignments/:id')
  findAssignment(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.studentExamAttemptsService.findAssignment(user, id);
  }

  @Post('exam-assignments/:id/attempts')
  startAttempt(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.studentExamAttemptsService.startAttempt(user, id);
  }

  @Get('exam-assignments/:id/attempts')
  listAttempts(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.studentExamAttemptsService.listAttempts(user, id);
  }

  @Get('attempts/:attemptId')
  findAttempt(
    @CurrentUser() user: RequestUser,
    @Param('attemptId') attemptId: string,
  ) {
    return this.studentExamAttemptsService.findAttempt(user, attemptId);
  }

  @Post('attempts/:attemptId/submit')
  submitAttempt(
    @CurrentUser() user: RequestUser,
    @Param('attemptId') attemptId: string,
    @Body() dto: SubmitExamAttemptDto,
  ) {
    return this.studentExamAttemptsService.submitAttempt(user, attemptId, dto);
  }
}
