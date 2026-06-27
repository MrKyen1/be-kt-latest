import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
// import { Permissions } from 'src/common/decorators/permissions.decorator';
import { AttachQuestionToExamDto } from '../dto/attach-question-to-exam.dto';
import { CreateExamDto } from '../dto/create-exam.dto';
import { ExamQueryDto } from '../dto/learning-query.dto';
import { ReorderExamQuestionsDto } from '../dto/reorder-exam-questions.dto';
import { UpdateContentStatusDto } from '../dto/status.dto';
import { UpdateExamQuestionDto } from '../dto/update-exam-question.dto';
import { UpdateExamDto } from '../dto/update-exam.dto';
import { ExamsService } from '../services/exams.service';

@ApiBearerAuth()
@ApiTags('Learning - Exams')
@Controller('learning/exams')
export class ExamsController {
  constructor(private readonly examsService: ExamsService) {}

  @Post()
  // @Permissions('learning.write')
  create(@Body() dto: CreateExamDto) {
    return this.examsService.create(dto);
  }

  @Get()
  // @Permissions('learning.read')
  findAll(@Query() query: ExamQueryDto) {
    return this.examsService.findAll(query);
  }

  @Get(':id')
  // @Permissions('learning.read')
  findOne(@Param('id') id: string) {
    return this.examsService.findOne(id);
  }

  @Patch(':id')
  // @Permissions('learning.write')
  update(@Param('id') id: string, @Body() dto: UpdateExamDto) {
    return this.examsService.update(id, dto);
  }

  @Patch(':id/status')
  // @Permissions('learning.publish')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateContentStatusDto) {
    return this.examsService.updateStatus(id, dto);
  }

  @Delete(':id')
  // @Permissions('learning.delete')
  inactive(@Param('id') id: string) {
    return this.examsService.inactive(id);
  }

  @Post(':id/questions')
  // @Permissions('learning.write')
  attachQuestion(
    @Param('id') id: string,
    @Body() dto: AttachQuestionToExamDto,
  ) {
    return this.examsService.attachQuestion(id, dto);
  }

  @Patch(':id/questions/reorder')
  // @Permissions('learning.write')
  reorderQuestions(
    @Param('id') id: string,
    @Body() dto: ReorderExamQuestionsDto,
  ) {
    return this.examsService.reorderQuestions(id, dto);
  }

  @Patch(':id/questions/:questionId')
  // @Permissions('learning.write')
  updateQuestion(
    @Param('id') id: string,
    @Param('questionId') questionId: string,
    @Body() dto: UpdateExamQuestionDto,
  ) {
    return this.examsService.updateQuestion(id, questionId, dto);
  }

  @Delete(':id/questions/:questionId')
  // @Permissions('learning.write')
  removeQuestion(
    @Param('id') id: string,
    @Param('questionId') questionId: string,
  ) {
    return this.examsService.removeQuestion(id, questionId);
  }
}
