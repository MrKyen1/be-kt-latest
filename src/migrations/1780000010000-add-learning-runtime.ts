import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLearningRuntime1780000010000 implements MigrationInterface {
  name = 'AddLearningRuntime1780000010000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE exam_assignment_status_enum AS ENUM ('active', 'cancelled')
    `);
    await queryRunner.query(`
      CREATE TYPE exam_assignment_student_status_enum AS ENUM ('assigned', 'in_progress', 'completed')
    `);
    await queryRunner.query(`
      CREATE TYPE exam_attempt_status_enum AS ENUM ('in_progress', 'submitted')
    `);
    await queryRunner.query(`
      CREATE TYPE exam_attempt_grading_status_enum AS ENUM ('auto_graded')
    `);

    await queryRunner.query(`
      CREATE TABLE exam_assignments (
        id uuid PRIMARY KEY,
        exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE RESTRICT,
        teacher_id uuid NOT NULL REFERENCES teachers(id) ON DELETE RESTRICT,
        class_id uuid NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
        title varchar,
        instructions text,
        status exam_assignment_status_enum NOT NULL DEFAULT 'active',
        is_active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_exam_assignments_teacher_class ON exam_assignments(teacher_id, class_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_exam_assignments_exam ON exam_assignments(exam_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE exam_assignment_students (
        id uuid PRIMARY KEY,
        assignment_id uuid NOT NULL REFERENCES exam_assignments(id) ON DELETE CASCADE,
        student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
        status exam_assignment_student_status_enum NOT NULL DEFAULT 'assigned',
        assigned_at timestamptz NOT NULL DEFAULT now(),
        attempts_count int NOT NULL DEFAULT 0,
        best_score numeric(10,2),
        best_percentage numeric(5,2),
        last_score numeric(10,2),
        last_percentage numeric(5,2),
        last_attempt_id uuid,
        completed_at timestamptz,
        is_active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (assignment_id, student_id)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_exam_assignment_students_student_status ON exam_assignment_students(student_id, status)`,
    );

    await queryRunner.query(`
      CREATE TABLE exam_attempts (
        id uuid PRIMARY KEY,
        assignment_student_id uuid NOT NULL REFERENCES exam_assignment_students(id) ON DELETE CASCADE,
        assignment_id uuid NOT NULL REFERENCES exam_assignments(id) ON DELETE CASCADE,
        exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE RESTRICT,
        student_id uuid NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
        attempt_number int NOT NULL,
        status exam_attempt_status_enum NOT NULL DEFAULT 'in_progress',
        started_at timestamptz NOT NULL DEFAULT now(),
        submitted_at timestamptz,
        duration_seconds int,
        time_limit_seconds_snapshot int,
        score numeric(10,2) NOT NULL DEFAULT 0,
        max_score numeric(10,2) NOT NULL DEFAULT 0,
        percentage numeric(5,2) NOT NULL DEFAULT 0,
        grading_status exam_attempt_grading_status_enum,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (assignment_student_id, attempt_number)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_exam_attempts_student_exam ON exam_attempts(student_id, exam_id)`,
    );
    await queryRunner.query(`
      ALTER TABLE exam_assignment_students
      ADD CONSTRAINT fk_exam_assignment_students_last_attempt
      FOREIGN KEY (last_attempt_id) REFERENCES exam_attempts(id) ON DELETE SET NULL
    `);

    await queryRunner.query(`
      CREATE TABLE exam_attempt_answers (
        id uuid PRIMARY KEY,
        attempt_id uuid NOT NULL REFERENCES exam_attempts(id) ON DELETE CASCADE,
        exam_question_id uuid NOT NULL REFERENCES exam_questions(id) ON DELETE RESTRICT,
        question_id uuid NOT NULL REFERENCES questions(id) ON DELETE RESTRICT,
        question_type questions_type_enum NOT NULL,
        order_index int NOT NULL,
        answer jsonb,
        correct_answer jsonb NOT NULL,
        question_snapshot jsonb NOT NULL,
        score numeric(10,2) NOT NULL DEFAULT 0,
        max_score numeric(10,2) NOT NULL DEFAULT 0,
        is_correct boolean NOT NULL DEFAULT false,
        feedback jsonb NOT NULL DEFAULT '{}',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (attempt_id, question_id)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE student_exam_summaries (
        id uuid PRIMARY KEY,
        student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        exam_id uuid NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
        attempts_count int NOT NULL DEFAULT 0,
        best_score numeric(10,2),
        best_percentage numeric(5,2),
        last_score numeric(10,2),
        last_percentage numeric(5,2),
        last_attempt_id uuid REFERENCES exam_attempts(id) ON DELETE SET NULL,
        last_submitted_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (student_id, exam_id)
      )
    `);

    await queryRunner.query(`
      INSERT INTO permissions (id, code, name, description)
      VALUES
        ('018f7f76-0000-7000-8000-000000000112', 'learning.assign', 'Assign learning exams', 'Assign published exams to classes and students'),
        ('018f7f76-0000-7000-8000-000000000113', 'learning.attempt', 'Attempt learning exams', 'Start and submit assigned exams')
      ON CONFLICT (code) DO NOTHING
    `);

    await queryRunner.query(`
      INSERT INTO role_permissions (id, role_id, permission_id)
      VALUES
        ('018f7f76-0000-7000-8000-000000000213', '018f7f76-0000-7000-8000-000000000002', '018f7f76-0000-7000-8000-000000000112'),
        ('018f7f76-0000-7000-8000-000000000214', '018f7f76-0000-7000-8000-000000000003', '018f7f76-0000-7000-8000-000000000113'),
        ('018f7f76-0000-7000-8000-000000000215', '018f7f76-0000-7000-8000-000000000001', '018f7f76-0000-7000-8000-000000000112'),
        ('018f7f76-0000-7000-8000-000000000216', '018f7f76-0000-7000-8000-000000000001', '018f7f76-0000-7000-8000-000000000113')
      ON CONFLICT (role_id, permission_id) DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM role_permissions
      WHERE permission_id IN (
        '018f7f76-0000-7000-8000-000000000112',
        '018f7f76-0000-7000-8000-000000000113'
      )
    `);
    await queryRunner.query(`
      DELETE FROM permissions
      WHERE code IN ('learning.assign', 'learning.attempt')
    `);

    await queryRunner.query(`DROP TABLE student_exam_summaries`);
    await queryRunner.query(`DROP TABLE exam_attempt_answers`);
    await queryRunner.query(
      `ALTER TABLE exam_assignment_students DROP CONSTRAINT fk_exam_assignment_students_last_attempt`,
    );
    await queryRunner.query(`DROP TABLE exam_attempts`);
    await queryRunner.query(`DROP TABLE exam_assignment_students`);
    await queryRunner.query(`DROP TABLE exam_assignments`);
    await queryRunner.query(`DROP TYPE exam_attempt_grading_status_enum`);
    await queryRunner.query(`DROP TYPE exam_attempt_status_enum`);
    await queryRunner.query(`DROP TYPE exam_assignment_student_status_enum`);
    await queryRunner.query(`DROP TYPE exam_assignment_status_enum`);
  }
}
