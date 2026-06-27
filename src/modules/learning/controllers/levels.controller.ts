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
import { CreateLevelDto } from '../dto/create-level.dto';
import { LevelQueryDto } from '../dto/learning-query.dto';
import { UpdateLevelDto } from '../dto/update-level.dto';
import { LevelsService } from '../services/levels.service';

@ApiBearerAuth()
@ApiTags('Learning - Levels')
@Controller('learning/levels')
export class LevelsController {
  constructor(private readonly levelsService: LevelsService) {}

  @Post()
  // @Permissions('learning.write')
  create(@Body() dto: CreateLevelDto) {
    return this.levelsService.create(dto);
  }

  @Get()
  // @Permissions('learning.read')
  findAll(@Query() query: LevelQueryDto) {
    return this.levelsService.findAll(query);
  }

  @Get(':id')
  // @Permissions('learning.read')
  findOne(@Param('id') id: string) {
    return this.levelsService.findOne(id);
  }

  @Patch(':id')
  // @Permissions('learning.write')
  update(@Param('id') id: string, @Body() dto: UpdateLevelDto) {
    return this.levelsService.update(id, dto);
  }

  @Delete(':id')
  // @Permissions('learning.delete')
  inactive(@Param('id') id: string) {
    return this.levelsService.inactive(id);
  }
}
