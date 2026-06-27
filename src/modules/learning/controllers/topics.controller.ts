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
import { CreateTopicDto } from '../dto/create-topic.dto';
import { TopicQueryDto } from '../dto/learning-query.dto';
import { UpdateTopicDto } from '../dto/update-topic.dto';
import { TopicsService } from '../services/topics.service';

@ApiBearerAuth()
@ApiTags('Learning - Topics')
@Controller('learning/topics')
export class TopicsController {
  constructor(private readonly topicsService: TopicsService) {}

  @Post()
  // @Permissions('learning.write')
  create(@Body() dto: CreateTopicDto) {
    return this.topicsService.create(dto);
  }

  @Get()
  // @Permissions('learning.read')
  findAll(@Query() query: TopicQueryDto) {
    return this.topicsService.findAll(query);
  }

  @Get(':id')
  // @Permissions('learning.read')
  findOne(@Param('id') id: string) {
    return this.topicsService.findOne(id);
  }

  @Patch(':id')
  // @Permissions('learning.write')
  update(@Param('id') id: string, @Body() dto: UpdateTopicDto) {
    return this.topicsService.update(id, dto);
  }

  @Delete(':id')
  // @Permissions('learning.delete')
  inactive(@Param('id') id: string) {
    return this.topicsService.inactive(id);
  }
}
