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
import { AttachExamToCurriculumDto } from '../dto/attach-exam-to-curriculum.dto';
import { CreateCurriculumDto } from '../dto/create-curriculum.dto';
import { CurriculumQueryDto } from '../dto/learning-query.dto';
import { ReorderCurriculumExamsDto } from '../dto/reorder-curriculum-exams.dto';
import { UpdateContentStatusDto } from '../dto/status.dto';
import { UpdateCurriculumExamDto } from '../dto/update-curriculum-exam.dto';
import { UpdateCurriculumDto } from '../dto/update-curriculum.dto';
import { CurriculumsService } from '../services/curriculums.service';

@ApiBearerAuth()
@ApiTags('Learning - Curriculums')
@Controller('learning/curriculums')
export class CurriculumsController {
  constructor(private readonly curriculumsService: CurriculumsService) {}

  @Post()
  // @Permissions('learning.write')
  create(@Body() dto: CreateCurriculumDto) {
    return this.curriculumsService.create(dto);
  }

  @Get()
  // @Permissions('learning.read')
  findAll(@Query() query: CurriculumQueryDto) {
    return this.curriculumsService.findAll(query);
  }

  @Get(':id')
  // @Permissions('learning.read')
  findOne(@Param('id') id: string) {
    return this.curriculumsService.findOne(id);
  }

  @Patch(':id')
  // @Permissions('learning.write')
  update(@Param('id') id: string, @Body() dto: UpdateCurriculumDto) {
    return this.curriculumsService.update(id, dto);
  }

  @Patch(':id/status')
  // @Permissions('learning.publish')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateContentStatusDto) {
    return this.curriculumsService.updateStatus(id, dto);
  }

  @Delete(':id')
  // @Permissions('learning.delete')
  inactive(@Param('id') id: string) {
    return this.curriculumsService.inactive(id);
  }

  @Post(':id/exams')
  // @Permissions('learning.write')
  attachExam(@Param('id') id: string, @Body() dto: AttachExamToCurriculumDto) {
    return this.curriculumsService.attachExam(id, dto);
  }

  @Patch(':id/exams/reorder')
  // @Permissions('learning.write')
  reorderExams(
    @Param('id') id: string,
    @Body() dto: ReorderCurriculumExamsDto,
  ) {
    return this.curriculumsService.reorderExams(id, dto);
  }

  @Patch(':id/exams/:examId')
  // @Permissions('learning.write')
  updateExam(
    @Param('id') id: string,
    @Param('examId') examId: string,
    @Body() dto: UpdateCurriculumExamDto,
  ) {
    return this.curriculumsService.updateExam(id, examId, dto);
  }

  @Delete(':id/exams/:examId')
  // @Permissions('learning.write')
  removeExam(@Param('id') id: string, @Param('examId') examId: string) {
    return this.curriculumsService.removeExam(id, examId);
  }
}
