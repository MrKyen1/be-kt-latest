import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCurriculumAssignments1780000011000 implements MigrationInterface {
  name = 'AddCurriculumAssignments1780000011000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE curriculum_assignment_status_enum AS ENUM ('active', 'cancelled')
    `);
    await queryRunner.query(`
      CREATE TYPE curriculum_assignment_student_status_enum AS ENUM ('assigned', 'in_progress', 'completed')
    `);
    await queryRunner.query(`
      CREATE TYPE curriculum_exam_progress_status_enum AS ENUM ('available', 'in_progress', 'completed')
    `);

    await queryRunner.query(`
      CREATE TABLE curriculum_assignments (
        id uuid PRIMARY KEY,
        curriculum_id uuid NOT NULL REFERENCES curriculums(id) ON DELETE RESTRICT,
        teacher_id uuid NOT NULL REFERENCES teachers(id) ON DELETE RESTRICT,
        class_id uuid NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
        title varchar,
        instructions text,
        status curriculum_assignment_status_enum NOT NULL DEFAULT 'active',
        is_active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_curriculum_assignments_teacher_class ON curriculum_assignments(teacher_id, class_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_curriculum_assignments_curriculum ON curriculum_assignments(curriculum_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE curriculum_assignment_students (
        id uuid PRIMARY KEY,
        assignment_id uuid NOT NULL REFERENCES curriculum_assignments(id) ON DELETE CASCADE,
        curriculum_id uuid NOT NULL REFERENCES curriculums(id) ON DELETE RESTRICT,
        student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
        status curriculum_assignment_student_status_enum NOT NULL DEFAULT 'assigned',
        assigned_at timestamptz NOT NULL DEFAULT now(),
        progress_percentage numeric(5,2) NOT NULL DEFAULT 0,
        completed_exams_count int NOT NULL DEFAULT 0,
        total_required_exams_count int NOT NULL DEFAULT 0,
        completed_at timestamptz,
        is_active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (assignment_id, student_id)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_curriculum_assignment_students_student_status ON curriculum_assignment_students(student_id, status)`,
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_curriculum_assignment_students_active_student_curriculum
      ON curriculum_assignment_students(student_id, curriculum_id)
      WHERE is_active = true
    `);

    await queryRunner.query(`
      ALTER TABLE exam_attempts
      ALTER COLUMN assignment_student_id DROP NOT NULL,
      ALTER COLUMN assignment_id DROP NOT NULL,
      ADD COLUMN curriculum_assignment_student_id uuid REFERENCES curriculum_assignment_students(id) ON DELETE CASCADE
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_exam_attempts_curriculum_assignment_student_exam_attempt
      ON exam_attempts(curriculum_assignment_student_id, exam_id, attempt_number)
      WHERE curriculum_assignment_student_id IS NOT NULL
    `);
    await queryRunner.query(`
      ALTER TABLE exam_attempts
      ADD CONSTRAINT chk_exam_attempts_single_source
      CHECK (
        (
          assignment_student_id IS NOT NULL
          AND assignment_id IS NOT NULL
          AND curriculum_assignment_student_id IS NULL
        )
        OR (
          assignment_student_id IS NULL
          AND assignment_id IS NULL
          AND curriculum_assignment_student_id IS NOT NULL
        )
      )
    `);

    await queryRunner.query(`
      CREATE TABLE student_curriculum_exam_progress (
        id uuid PRIMARY KEY,
        assignment_student_id uuid NOT NULL REFERENCES curriculum_assignment_students(id) ON DELETE CASCADE,
        student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
        curriculum_id uuid NOT NULL REFERENCES curriculums(id) ON DELETE RESTRICT,
        exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE RESTRICT,
        curriculum_exam_id uuid NOT NULL REFERENCES curriculum_exams(id) ON DELETE RESTRICT,
        status curriculum_exam_progress_status_enum NOT NULL DEFAULT 'available',
        attempts_count int NOT NULL DEFAULT 0,
        best_score numeric(10,2),
        best_percentage numeric(5,2),
        last_attempt_id uuid REFERENCES exam_attempts(id) ON DELETE SET NULL,
        completed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (assignment_student_id, exam_id)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_student_curriculum_exam_progress_student_curriculum ON student_curriculum_exam_progress(student_id, curriculum_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE student_curriculum_exam_progress`);
    await queryRunner.query(`
      DELETE FROM exam_attempts
      WHERE curriculum_assignment_student_id IS NOT NULL
    `);
    await queryRunner.query(
      `ALTER TABLE exam_attempts DROP CONSTRAINT chk_exam_attempts_single_source`,
    );
    await queryRunner.query(
      `DROP INDEX uq_exam_attempts_curriculum_assignment_student_exam_attempt`,
    );
    await queryRunner.query(`
      ALTER TABLE exam_attempts
      DROP COLUMN curriculum_assignment_student_id,
      ALTER COLUMN assignment_id SET NOT NULL,
      ALTER COLUMN assignment_student_id SET NOT NULL
    `);
    await queryRunner.query(`DROP TABLE curriculum_assignment_students`);
    await queryRunner.query(`DROP TABLE curriculum_assignments`);
    await queryRunner.query(`DROP TYPE curriculum_exam_progress_status_enum`);
    await queryRunner.query(
      `DROP TYPE curriculum_assignment_student_status_enum`,
    );
    await queryRunner.query(`DROP TYPE curriculum_assignment_status_enum`);
  }
}
