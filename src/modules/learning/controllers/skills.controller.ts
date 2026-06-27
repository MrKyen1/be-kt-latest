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
import { CreateSkillDto } from '../dto/create-skill.dto';
import { SkillQueryDto } from '../dto/learning-query.dto';
import { UpdateSkillDto } from '../dto/update-skill.dto';
import { SkillsService } from '../services/skills.service';

@ApiBearerAuth()
@ApiTags('Learning - Skills')
@Controller('learning/skills')
export class SkillsController {
  constructor(private readonly skillsService: SkillsService) {}

  @Post()
  // @Permissions('learning.write')
  create(@Body() dto: CreateSkillDto) {
    return this.skillsService.create(dto);
  }

  @Get()
  // @Permissions('learning.read')
  findAll(@Query() query: SkillQueryDto) {
    return this.skillsService.findAll(query);
  }

  @Get(':id')
  // @Permissions('learning.read')
  findOne(@Param('id') id: string) {
    return this.skillsService.findOne(id);
  }

  @Patch(':id')
  // @Permissions('learning.write')
  update(@Param('id') id: string, @Body() dto: UpdateSkillDto) {
    return this.skillsService.update(id, dto);
  }

  @Delete(':id')
  // @Permissions('learning.delete')
  inactive(@Param('id') id: string) {
    return this.skillsService.inactive(id);
  }
}
