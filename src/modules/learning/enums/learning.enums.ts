export enum QuestionType {
  MULTIPLE_CHOICE = 'multiple_choice',
  AUDIO_CHOICE = 'audio_choice',
  WORD_ORDERING = 'word_ordering',
  READING_COMPREHENSION = 'reading_comprehension',
  SENTENCE_REWRITE = 'sentence_rewrite',
  HINT_REWRITE = 'hint_rewrite',
  ERROR_CORRECTION = 'error_correction',
  IMAGE_CHOICE = 'image_choice',
  MATCHING = 'matching',
}

export enum MediaType {
  AUDIO = 'audio',
  IMAGE = 'image',
  VIDEO = 'video',
}

export enum QuestionMediaRole {
  PROMPT_AUDIO = 'prompt_audio',
  PROMPT_IMAGE = 'prompt_image',
  EXPLANATION_AUDIO = 'explanation_audio',
  EXPLANATION_IMAGE = 'explanation_image',
  ATTACHMENT = 'attachment',
}

export enum ContentStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  ARCHIVED = 'archived',
}

export enum GradingMode {
  EXACT = 'exact',
  NORMALIZED = 'normalized',
}

export enum ExamAssignmentStatus {
  ACTIVE = 'active',
  CANCELLED = 'cancelled',
}

export enum ExamAssignmentStudentStatus {
  ASSIGNED = 'assigned',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}

export enum ExamAttemptStatus {
  IN_PROGRESS = 'in_progress',
  SUBMITTED = 'submitted',
}

export enum ExamAttemptGradingStatus {
  AUTO_GRADED = 'auto_graded',
}

export enum CurriculumAssignmentStatus {
  ACTIVE = 'active',
  CANCELLED = 'cancelled',
}

export enum CurriculumAssignmentStudentStatus {
  ASSIGNED = 'assigned',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}

export enum CurriculumExamProgressStatus {
  AVAILABLE = 'available',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}
