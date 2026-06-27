import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { StudentExamAttemptsService } from './modules/learning/services/student-exam-attempts.service';
import { StudentCurriculumsService } from './modules/learning/services/student-curriculums.service';

async function main() {
  console.log("Bootstrapping NestJS application context...");
  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  console.log("App context initialized.");

  const service = app.get(StudentExamAttemptsService);
  const user = { id: '019ec448-71b0-76bc-b821-4b758e23e6ea', roleCode: 'student', permissions: [] } as any;

  try {
    console.log("Calling findAssignments for student Kiên...");
    const res = await service.findAssignments(user, { page: 1, limit: 10 });
    console.log("Success! Result:", JSON.stringify(res));
  } catch (err) {
    console.error("Error occurred in findAssignments:");
    console.error(err);
  }

  const curriculumsService = app.get(StudentCurriculumsService);
  try {
    console.log("Calling findAssignedCurriculums for student Kiên...");
    const res = await curriculumsService.findAssignedCurriculums(user, { page: 1, limit: 10 });
    console.log("Success! Result:", JSON.stringify(res));
  } catch (err) {
    console.error("Error occurred in findAssignedCurriculums:");
    console.error(err);
  }

  await app.close();
}

main().catch(err => {
  console.error("Fatal error:", err);
});
