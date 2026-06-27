import { MigrationInterface, QueryRunner } from 'typeorm';

export class ConvertQuestionMediaRoleToEnum1780000007000 implements MigrationInterface {
  name = 'ConvertQuestionMediaRoleToEnum1780000007000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE question_media_role_enum AS ENUM (
        'prompt_audio',
        'prompt_image',
        'explanation_audio',
        'explanation_image',
        'attachment'
      )
    `);
    await queryRunner.query(`
      ALTER TABLE question_media
      ALTER COLUMN role TYPE question_media_role_enum
      USING role::question_media_role_enum
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE question_media
      ALTER COLUMN role TYPE varchar
      USING role::text
    `);
    await queryRunner.query(`DROP TYPE question_media_role_enum`);
  }
}
