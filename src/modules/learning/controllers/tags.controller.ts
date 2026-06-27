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
import { CreateTagDto } from '../dto/create-tag.dto';
import { TagQueryDto } from '../dto/learning-query.dto';
import { UpdateTagDto } from '../dto/update-tag.dto';
import { TagsService } from '../services/tags.service';

@ApiBearerAuth()
@ApiTags('Learning - Tags')
@Controller('learning/tags')
export class TagsController {
  constructor(private readonly tagsService: TagsService) {}

  @Post()
  // @Permissions('learning.write')
  create(@Body() dto: CreateTagDto) {
    return this.tagsService.create(dto);
  }

  @Get()
  // @Permissions('learning.read')
  findAll(@Query() query: TagQueryDto) {
    return this.tagsService.findAll(query);
  }

  @Get(':id')
  // @Permissions('learning.read')
  findOne(@Param('id') id: string) {
    return this.tagsService.findOne(id);
  }

  @Patch(':id')
  // @Permissions('learning.write')
  update(@Param('id') id: string, @Body() dto: UpdateTagDto) {
    return this.tagsService.update(id, dto);
  }

  @Delete(':id')
  // @Permissions('learning.delete')
  inactive(@Param('id') id: string) {
    return this.tagsService.inactive(id);
  }
}
