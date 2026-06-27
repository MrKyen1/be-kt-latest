import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedGranularLearningPermissions1780000009000 implements MigrationInterface {
  name = 'SeedGranularLearningPermissions1780000009000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO permissions (id, code, name, description)
      VALUES
        ('018f7f76-0000-7000-8000-000000000107', 'learning.read', 'Read learning content', 'View learning content'),
        ('018f7f76-0000-7000-8000-000000000108', 'learning.write', 'Write learning content', 'Create and update learning content'),
        ('018f7f76-0000-7000-8000-000000000109', 'learning.publish', 'Publish learning content', 'Publish and archive learning content'),
        ('018f7f76-0000-7000-8000-000000000110', 'learning.delete', 'Delete learning content', 'Deactivate learning content'),
        ('018f7f76-0000-7000-8000-000000000111', 'learning.media.upload', 'Upload learning media', 'Upload local learning media files')
      ON CONFLICT (code) DO NOTHING
    `);

    await queryRunner.query(`
      INSERT INTO role_permissions (id, role_id, permission_id)
      VALUES
        ('018f7f76-0000-7000-8000-000000000208', '018f7f76-0000-7000-8000-000000000001', '018f7f76-0000-7000-8000-000000000107'),
        ('018f7f76-0000-7000-8000-000000000209', '018f7f76-0000-7000-8000-000000000001', '018f7f76-0000-7000-8000-000000000108'),
        ('018f7f76-0000-7000-8000-000000000210', '018f7f76-0000-7000-8000-000000000001', '018f7f76-0000-7000-8000-000000000109'),
        ('018f7f76-0000-7000-8000-000000000211', '018f7f76-0000-7000-8000-000000000001', '018f7f76-0000-7000-8000-000000000110'),
        ('018f7f76-0000-7000-8000-000000000212', '018f7f76-0000-7000-8000-000000000001', '018f7f76-0000-7000-8000-000000000111')
      ON CONFLICT (role_id, permission_id) DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM role_permissions
      WHERE permission_id IN (
        '018f7f76-0000-7000-8000-000000000107',
        '018f7f76-0000-7000-8000-000000000108',
        '018f7f76-0000-7000-8000-000000000109',
        '018f7f76-0000-7000-8000-000000000110',
        '018f7f76-0000-7000-8000-000000000111'
      )
    `);
    await queryRunner.query(`
      DELETE FROM permissions
      WHERE code IN (
        'learning.read',
        'learning.write',
        'learning.publish',
        'learning.delete',
        'learning.media.upload'
      )
    `);
  }
}
