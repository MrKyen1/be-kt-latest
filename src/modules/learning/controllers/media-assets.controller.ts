/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { type MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import { type Response } from 'express';
import { mkdirSync } from 'fs';
import { diskStorage } from 'multer';
import { extname, isAbsolute, resolve } from 'path';
import { Public } from 'src/common/decorators/public.decorator';
// import { Permissions } from 'src/common/decorators/permissions.decorator';
import { CreateMediaAssetDto } from '../dto/create-media-asset.dto';
import { MediaAssetQueryDto } from '../dto/learning-query.dto';
import { UpdateMediaAssetDto } from '../dto/update-media-asset.dto';
import { UploadMediaAssetDto } from '../dto/upload-media-asset.dto';
import {
  MediaAssetsService,
  type UploadedMultipartFile,
} from '../services/media-assets.service';

const learningUploadDir = () => {
  const configured = process.env.LEARNING_UPLOAD_DIR ?? 'uploads/learning';
  return isAbsolute(configured)
    ? resolve(configured)
    : resolve(process.cwd(), configured);
};

const mediaAssetMulterOptions = (): MulterOptions => ({
  storage: diskStorage({
    destination: (_request, _file, callback) => {
      const uploadDir = learningUploadDir();
      mkdirSync(uploadDir, { recursive: true });
      callback(null, uploadDir);
    },
    filename: (_request, file, callback) => {
      const extension = extname(file.originalname ?? '').toLowerCase();
      callback(null, `${randomUUID()}${extension}`);
    },
  }),
  limits: {
    fileSize: Number(process.env.LEARNING_UPLOAD_MAX_BYTES ?? 52428800),
  },
  fileFilter: (_request, file, callback) => {
    const allowed =
      file.mimetype.startsWith('image/') ||
      file.mimetype.startsWith('audio/') ||
      file.mimetype.startsWith('video/');
    callback(null, allowed);
  },
});

@ApiBearerAuth()
@ApiTags('Learning - Media Assets')
@Controller('learning/media-assets')
export class MediaAssetsController {
  constructor(private readonly mediaAssetsService: MediaAssetsService) {}

  @Post()
  // @Permissions('learning.write')
  create(@Body() dto: CreateMediaAssetDto) {
    return this.mediaAssetsService.create(dto);
  }

  @Post('upload')
  // @Permissions('learning.media.upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', mediaAssetMulterOptions()))
  upload(
    @UploadedFile() file: UploadedMultipartFile | undefined,
    @Body() dto: UploadMediaAssetDto,
  ) {
    return this.mediaAssetsService.upload(file, dto);
  }

  @Post('upload/multiple')
  // @Permissions('learning.media.upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FilesInterceptor(
      'files',
      Number(process.env.LEARNING_UPLOAD_MAX_FILES ?? 20),
      mediaAssetMulterOptions(),
    ),
  )
  uploadMany(
    @UploadedFiles() files: UploadedMultipartFile[] | undefined,
    @Body() dto: UploadMediaAssetDto,
  ) {
    return this.mediaAssetsService.uploadMany(files, dto);
  }

  @Get('files/:filename')
  @Public()
  serveFile(@Param('filename') filename: string, @Res() response: Response) {
    return response.sendFile(
      this.mediaAssetsService.resolveUploadedFile(filename),
    );
  }

  @Get()
  // @Permissions('learning.read')
  findAll(@Query() query: MediaAssetQueryDto) {
    return this.mediaAssetsService.findAll(query);
  }

  @Get(':id')
  // @Permissions('learning.read')
  findOne(@Param('id') id: string) {
    return this.mediaAssetsService.findOne(id);
  }

  @Patch(':id')
  // @Permissions('learning.write')
  update(@Param('id') id: string, @Body() dto: UpdateMediaAssetDto) {
    return this.mediaAssetsService.update(id, dto);
  }

  @Delete(':id')
  // @Permissions('learning.delete')
  inactive(@Param('id') id: string) {
    return this.mediaAssetsService.inactive(id);
  }
}
