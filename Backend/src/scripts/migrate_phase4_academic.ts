import type mysql from 'mysql2/promise';
import { pool } from '../config/database';
import {
  DEFAULT_SEMESTER,
  findRoomOption,
  parseCourseTimeRange,
  parseScheduleDays,
  formatScheduleDaysLabel,
  formatScheduleTimeLabel,
} from '../utils/academicCatalog';

type Queryable = Pick<mysql.Connection, 'execute' | 'query'>;

async function ensureColumn(db: Queryable, table: string, column: string, definition: string) {
  const [rows] = await db.query<any[]>(
    `SELECT COUNT(*) AS cnt
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  if ((rows[0]?.cnt || 0) === 0) {
    await db.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    console.log(`[DB] Added ${table}.${column}`);
  }
}

export async function migratePhase4Academic(db: Queryable = pool) {
  await ensureColumn(db, 'users', 'academic_status', "ENUM('active','suspended','graduated','withdrawn') DEFAULT 'active'");
  await ensureColumn(db, 'users', 'academic_rank', 'VARCHAR(50) NULL');
  await ensureColumn(db, 'users', 'employment_type', 'VARCHAR(30) NULL');
  await ensureColumn(db, 'users', 'admission_semester', 'VARCHAR(50) NULL');
  await ensureColumn(db, 'users', 'study_track', "VARCHAR(50) DEFAULT 'regular'");
  await ensureColumn(db, 'users', 'advisor_id', 'VARCHAR(50) NULL');
  await ensureColumn(db, 'users', 'national_id', 'VARCHAR(50) UNIQUE NULL');
  await ensureColumn(db, 'users', 'phone', 'VARCHAR(30) NULL');
  await ensureColumn(db, 'users', 'must_change_password', 'BOOLEAN DEFAULT FALSE');

  await ensureColumn(db, 'courses', 'department', 'VARCHAR(150) NULL');
  await ensureColumn(db, 'courses', 'room_id', 'VARCHAR(50) NULL');
  await ensureColumn(db, 'courses', 'schedule_days', 'VARCHAR(100) NULL');
  await ensureColumn(db, 'courses', 'start_time', 'VARCHAR(10) NULL');
  await ensureColumn(db, 'courses', 'end_time', 'VARCHAR(10) NULL');

  // Release unique identifiers held by previously soft-deleted records
  await db.query(
    `UPDATE users
     SET is_active = FALSE,
         email = LEFT(CONCAT('del_', id, '_', email), 255),
         student_id = NULL,
         teacher_code = NULL,
         national_id = NULL
     WHERE deleted_at IS NOT NULL
       AND (student_id IS NOT NULL OR teacher_code IS NOT NULL OR national_id IS NOT NULL OR email NOT LIKE 'del_%')`
  );
  await db.query(
    `UPDATE courses
     SET code = LEFT(CONCAT('DEL_', id, '_', code), 30)
     WHERE deleted_at IS NOT NULL AND code NOT LIKE 'DEL_%'`
  );

  // Backfill structured course schedule metadata for existing rows safely
  const [courses] = await db.query<any[]>(
    `SELECT id, semester, room_id, room, schedule_days, schedule_day, start_time, end_time, schedule_time
     FROM courses WHERE deleted_at IS NULL`
  );
  for (const c of courses) {
    if (c.schedule_days && c.start_time && c.end_time && c.semester) continue;
    const days = parseScheduleDays(c.schedule_days, c.schedule_day);
    const normDays = days.length > 0 ? days : (['sun', 'tue'] as const);
    const timeRange = parseCourseTimeRange(c.start_time, c.end_time, c.schedule_time);
    const roomOpt = findRoomOption(c.room_id, c.room);
    const startTime = c.start_time || timeRange?.start || '09:00';
    const endTime = c.end_time || timeRange?.end || '10:30';

    await db.query(
      `UPDATE courses
       SET semester = COALESCE(semester, ?),
           room_id = COALESCE(room_id, ?),
           schedule_days = COALESCE(schedule_days, ?),
           start_time = COALESCE(start_time, ?),
           end_time = COALESCE(end_time, ?),
           schedule_day = ?,
           schedule_time = ?
       WHERE id = ?`,
      [
        DEFAULT_SEMESTER,
        roomOpt?.id || null,
        JSON.stringify([...normDays]),
        startTime,
        endTime,
        formatScheduleDaysLabel([...normDays]),
        formatScheduleTimeLabel(startTime, endTime),
        c.id,
      ]
    );
  }

  console.log('✅ Phase 4 academic schema migration complete.');
}

if (require.main === module) {
  migratePhase4Academic()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Migration error:', err);
      process.exit(1);
    });
}
