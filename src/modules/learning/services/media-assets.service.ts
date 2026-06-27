import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isAbsolute, resolve } from 'path';
import { paginate } from 'src/common/utils/pagination.util';
import { DataSource, Repository } from 'typeorm';
import { CreateMediaAssetDto } from '../dto/create-media-asset.dto';
import { MediaAssetQueryDto } from '../dto/learning-query.dto';
import { UpdateMediaAssetDto } from '../dto/update-media-asset.dto';
import { UploadMediaAssetDto } from '../dto/upload-media-asset.dto';
import { MatchingPair } from '../entities/matching-pair.entity';
import { MediaAsset } from '../entities/media-asset.entity';
import { QuestionMedia } from '../entities/question-media.entity';
import { MediaType } from '../enums/learning.enums';
import {
  applySort,
  assertFreshUpdate,
  omitKeys,
  stripUndefined,
} from '../utils/learning-admin.util';

export interface UploadedMultipartFile {
  filename?: string;
  mimetype?: string;
  originalname?: string;
  size?: number;
}

@Injectable()
export class MediaAssetsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(MediaAsset)
    private readonly mediaAssetRepository: Repository<MediaAsset>,
  ) {}

  async create(dto: CreateMediaAssetDto) {
    const mediaAsset = this.mediaAssetRepository.create(dto);
    return { data: await this.mediaAssetRepository.save(mediaAsset) };
  }

  async upload(
    file: UploadedMultipartFile | undefined,
    dto: UploadMediaAssetDto,
  ) {
    const mediaAsset = this.createUploadedMediaAsset(file, dto);

    return { data: await this.mediaAssetRepository.save(mediaAsset) };
  }

  async uploadMany(
    files: UploadedMultipartFile[] | undefined,
    dto: UploadMediaAssetDto,
  ) {
    if (!files?.length) {
      throw new BadRequestException('File upload là bắt buộc');
    }

    const mediaAssets = files.map((file) =>
      this.createUploadedMediaAsset(file, dto),
    );

    return { data: await this.mediaAssetRepository.save(mediaAssets) };
  }

  async findAll(query: MediaAssetQueryDto) {
    const qb = this.mediaAssetRepository
      .createQueryBuilder('mediaAsset')
      .where('mediaAsset.is_active = :isActive', {
        isActive: query.isActive ?? true,
      });

    if (query.type) {
      qb.andWhere('mediaAsset.type = :type', { type: query.type });
    }

    if (query.search) {
      qb.andWhere(
        '(mediaAsset.url ILIKE :search OR mediaAsset.storage_key ILIKE :search OR mediaAsset.alt_text ILIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    applySort(
      qb,
      query.sortBy,
      query.sortOrder,
      {
        type: 'mediaAsset.type',
        url: 'mediaAsset.url',
        createdAt: 'mediaAsset.created_at',
        updatedAt: 'mediaAsset.updated_at',
      },
      'createdAt',
      'DESC',
    );

    return paginate(qb, query);
  }

  async findOne(id: string) {
    const mediaAsset = await this.mediaAssetRepository.findOne({
      where: { id, isActive: true },
    });
    if (!mediaAsset) {
      throw new NotFoundException('Không tìm thấy tài nguyên media');
    }
    return { data: mediaAsset };
  }

  async update(id: string, dto: UpdateMediaAssetDto) {
    const mediaAsset = await this.findActive(id);
    assertFreshUpdate(mediaAsset.updatedAt, dto.expectedUpdatedAt);
    const changes = omitKeys(dto, ['expectedUpdatedAt']);
    Object.assign(mediaAsset, stripUndefined(changes));
    return { data: await this.mediaAssetRepository.save(mediaAsset) };
  }

  async inactive(id: string) {
    const mediaAsset = await this.findActive(id);
    await this.ensureNotReferenced(id);
    mediaAsset.isActive = false;
    await this.mediaAssetRepository.save(mediaAsset);
    return { data: { id: mediaAsset.id, isActive: mediaAsset.isActive } };
  }

  resolveUploadedFile(filename: string) {
    if (!filename || filename.includes('/') || filename.includes('\\')) {
      throw new BadRequestException('Tên file không hợp lệ');
    }

    const absolutePath = resolve(this.uploadDir(), filename);
    this.assertPathInsideUploadDir(absolutePath);
    return absolutePath;
  }

  maxUploadBytes() {
    return Number(process.env.LEARNING_UPLOAD_MAX_BYTES ?? 52428800);
  }

  private createUploadedMediaAsset(
    file: UploadedMultipartFile | undefined,
    dto: UploadMediaAssetDto,
  ) {
    if (!file?.filename || !file.mimetype) {
      throw new BadRequestException('File upload là bắt buộc');
    }

    const type = this.mediaTypeFromMime(file.mimetype);
    if (!type) {
      throw new BadRequestException('Chỉ hỗ trợ file image, audio hoặc video');
    }

    const maxBytes = this.maxUploadBytes();
    if (file.size !== undefined && file.size > maxBytes) {
      throw new BadRequestException('File vượt quá dung lượng cho phép');
    }

    const storageKey = file.filename;
    return this.mediaAssetRepository.create({
      type,
      url: `${this.publicPrefix()}/${file.filename}`,
      storageKey,
      mimeType: file.mimetype,
      altText: dto.altText,
    });
  }

  private async findActive(id: string) {
    const mediaAsset = await this.mediaAssetRepository.findOne({
      where: { id, isActive: true },
    });
    if (!mediaAsset) {
      throw new NotFoundException('Không tìm thấy tài nguyên media');
    }
    return mediaAsset;
  }

  private uploadDir() {
    const configured = process.env.LEARNING_UPLOAD_DIR ?? 'uploads/learning';
    return isAbsolute(configured)
      ? resolve(configured)
      : resolve(process.cwd(), configured);
  }

  private publicPrefix() {
    return (
      process.env.LEARNING_UPLOAD_PUBLIC_PREFIX ??
      '/api/v1/learning/media-assets/files'
    ).replace(/\/$/, '');
  }

  private assertPathInsideUploadDir(absolutePath: string) {
    const root = this.uploadDir();
    const normalized = resolve(absolutePath);
    if (
      normalized !== root &&
      !normalized.startsWith(`${root}\\`) &&
      !normalized.startsWith(`${root}/`)
    ) {
      throw new BadRequestException('Đường dẫn file không hợp lệ');
    }
  }

  private mediaTypeFromMime(mimeType: string) {
    if (mimeType.startsWith('image/')) return MediaType.IMAGE;
    if (mimeType.startsWith('audio/')) return MediaType.AUDIO;
    if (mimeType.startsWith('video/')) return MediaType.VIDEO;
    return undefined;
  }

  private async ensureNotReferenced(id: string) {
    const [questionMedia, matchingPair] = await Promise.all([
      this.dataSource
        .getRepository(QuestionMedia)
        .createQueryBuilder('questionMedia')
        .innerJoin('questionMedia.question', 'question')
        .where('questionMedia.media_id = :id', { id })
        .andWhere('question.is_active = true')
        .getExists(),
      this.dataSource
        .getRepository(MatchingPair)
        .createQueryBuilder('pair')
        .innerJoin('pair.question', 'question')
        .where('pair.left_media_id = :id OR pair.right_media_id = :id', { id })
        .andWhere('question.is_active = true')
        .getExists(),
    ]);

    if (questionMedia || matchingPair) {
      throw new ConflictException('Media đang được câu hỏi tham chiếu');
    }
  }
}
