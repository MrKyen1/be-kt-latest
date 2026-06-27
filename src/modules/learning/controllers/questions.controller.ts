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
import { CreateQuestionDto } from '../dto/create-question.dto';
import { QuestionQueryDto } from '../dto/learning-query.dto';
import { UpdateContentStatusDto } from '../dto/status.dto';
import { UpdateQuestionDto } from '../dto/update-question.dto';
import { QuestionsService } from '../services/questions.service';

@ApiBearerAuth()
@ApiTags('Learning - Questions')
@Controller('learning/questions')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}

  @Post()
  // @Permissions('learning.write')
  create(@Body() dto: CreateQuestionDto) {
    return this.questionsService.create(dto);
  }

  @Get()
  // @Permissions('learning.read')
  findAll(@Query() query: QuestionQueryDto) {
    return this.questionsService.findAll(query);
  }

  @Get(':id')
  // @Permissions('learning.read')
  findOne(@Param('id') id: string) {
    return this.questionsService.findOne(id);
  }

  @Patch(':id')
  // @Permissions('learning.write')
  update(@Param('id') id: string, @Body() dto: UpdateQuestionDto) {
    return this.questionsService.update(id, dto);
  }

  @Patch(':id/status')
  // @Permissions('learning.publish')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateContentStatusDto) {
    return this.questionsService.updateStatus(id, dto);
  }

  @Delete(':id')
  // @Permissions('learning.delete')
  inactive(@Param('id') id: string) {
    return this.questionsService.inactive(id);
  }
}
