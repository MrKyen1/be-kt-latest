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
import { CreateReadingPassageDto } from '../dto/create-reading-passage.dto';
import { ReadingPassageQueryDto } from '../dto/learning-query.dto';
import { UpdateReadingPassageDto } from '../dto/update-reading-passage.dto';
import { ReadingPassagesService } from '../services/reading-passages.service';

@ApiBearerAuth()
@ApiTags('Learning - Reading Passages')
@Controller('learning/reading-passages')
export class ReadingPassagesController {
  constructor(
    private readonly readingPassagesService: ReadingPassagesService,
  ) {}

  @Post()
  // @Permissions('learning.write')
  create(@Body() dto: CreateReadingPassageDto) {
    return this.readingPassagesService.create(dto);
  }

  @Get()
  // @Permissions('learning.read')
  findAll(@Query() query: ReadingPassageQueryDto) {
    return this.readingPassagesService.findAll(query);
  }

  @Get(':id')
  // @Permissions('learning.read')
  findOne(@Param('id') id: string) {
    return this.readingPassagesService.findOne(id);
  }

  @Patch(':id')
  // @Permissions('learning.write')
  update(@Param('id') id: string, @Body() dto: UpdateReadingPassageDto) {
    return this.readingPassagesService.update(id, dto);
  }

  @Delete(':id')
  // @Permissions('learning.delete')
  inactive(@Param('id') id: string) {
    return this.readingPassagesService.inactive(id);
  }
}
