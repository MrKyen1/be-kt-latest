import { MigrationInterface, QueryRunner } from 'typeorm';

export class UserDatesDateOnly1780000012000 implements MigrationInterface {
  name = 'UserDatesDateOnly1780000012000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
      ALTER COLUMN start_date TYPE date USING start_date::date,
      ALTER COLUMN end_date TYPE date USING end_date::date
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
      ALTER COLUMN start_date TYPE timestamp USING start_date::timestamp,
      ALTER COLUMN end_date TYPE timestamp USING end_date::timestamp
    `);
  }
}
