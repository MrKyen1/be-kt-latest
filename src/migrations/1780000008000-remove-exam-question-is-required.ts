import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveExamQuestionIsRequired1780000008000 implements MigrationInterface {
  name = 'RemoveExamQuestionIsRequired1780000008000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE exam_questions DROP COLUMN is_required`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE exam_questions ADD COLUMN is_required boolean NOT NULL DEFAULT true`,
    );
  }
}
