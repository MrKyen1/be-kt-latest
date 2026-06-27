import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveLearningMetadata1780000006000 implements MigrationInterface {
  name = 'RemoveLearningMetadata1780000006000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE question_options DROP COLUMN metadata`,
    );
    await queryRunner.query(`ALTER TABLE questions DROP COLUMN metadata`);
    await queryRunner.query(`ALTER TABLE exams DROP COLUMN metadata`);
    await queryRunner.query(`ALTER TABLE curriculums DROP COLUMN metadata`);
    await queryRunner.query(
      `ALTER TABLE reading_passages DROP COLUMN metadata`,
    );
    await queryRunner.query(`ALTER TABLE media_assets DROP COLUMN metadata`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE media_assets ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'`,
    );
    await queryRunner.query(
      `ALTER TABLE reading_passages ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'`,
    );
    await queryRunner.query(
      `ALTER TABLE curriculums ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'`,
    );
    await queryRunner.query(
      `ALTER TABLE exams ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'`,
    );
    await queryRunner.query(
      `ALTER TABLE questions ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'`,
    );
    await queryRunner.query(
      `ALTER TABLE question_options ADD COLUMN metadata jsonb NOT NULL DEFAULT '{}'`,
    );
  }
}
