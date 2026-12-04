import { getGradeItems } from './gradeEngineService';
import { pool } from '../config/database';
import {
  DEFAULT_SEMESTER,
  RoomOption,
  detectCourseScheduleConflicts,
  findRoomOption,
  formatScheduleDaysLabel,
  formatScheduleTimeLabel,
  parseCourseTimeRange,
  parseScheduleDays,
} from '../utils/academicCatalog';
import {
  getRoomsCatalog,
  getSemestersCatalog,
  resolveDepartmentFromCatalog,
} from './catalogService';

export interface CreateCourseRequest {
  code: string;
  name: string;
  department?: string | null;
  teacher_id?: string | null;
  description?: string | null;
  credit_hours?: number | null;
  semester?: string | null;
  capacity?: number | null;
  room_id?: string | null;
  schedule_days?: string[] | null;
  start_time?: string | null;
  end_time?: string | null;
  schedule_day?: string | null;
  schedule_time?: string | null;
  room?: string | null;
}

export interface UpdateCourseRequest {
  code?: string;
  name?: string;
  department?: string | null;
  teacher_id?: string | null;
  description?: string | null;
  credit_hours?: number | null;
  semester?: string | null;
  capacity?: number | null;
  room_id?: string | null;
  schedule_days?: string[] | null;
  start_time?: string | null;
  end_time?: string | null;
  schedule_day?: string | null;
  schedule_time?: string | null;
  room?: string | null;
}

export class ConflictError extends Error {
  status = 409;
  conflicts: any[];
  constructor(message: string, conflicts: any[] = []) {
    super(message);
    this.conflicts = conflicts;
  }
}

export class ValidationDomainError extends Error {
  status = 400;
  constructor(message: string) {
    super(message);
  }
}

function mapCourseRow(row: any, roomsCatalog?: RoomOption[]) {
  const scheduleDays = parseScheduleDays(row.schedule_days, row.schedule_day);
  const parsedTime = parseCourseTimeRange(row.start_time, row.end_time, row.schedule_time);
  const roomOpt = findRoomOption(row.room_id, row.room, roomsCatalog);

  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    department: row.department || row.teacher_department || null,
    teacher_id: row.teacher_id,
    teacher_name: row.teacher_name,
    teacher_department: row.teacher_department,
    teacher_rank: row.teacher_rank || null,
    credit_hours: parseInt(row.credit_hours, 10) || 3,
    semester: row.semester || DEFAULT_SEMESTER,
    capacity: row.capacity ? parseInt(row.capacity, 10) : 50,
    room_id: row.room_id || roomOpt?.id || null,
    room: row.room || roomOpt?.name || 'قاعة 101',
    schedule_days: scheduleDays,
    start_time: row.start_time || parsedTime?.start || '09:00',
    end_time: row.end_time || parsedTime?.end || '10:30',
    schedule_day: row.schedule_day || formatScheduleDaysLabel(scheduleDays),
    schedule_time: row.schedule_time || formatScheduleTimeLabel(row.start_time || parsedTime?.start, row.end_time || parsedTime?.end),
    students_count: row.students_count !== undefined ? parseInt(row.students_count, 10) || 0 : undefined,
    lectures_count: row.lectures_count !== undefined ? parseInt(row.lectures_count, 10) || 0 : undefined,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function resolveStructuredSchedule(
  input: {
    room_id?: string | null;
    room?: string | null;
    schedule_days?: string[] | null;
    schedule_day?: string | null;
    start_time?: string | null;
    end_time?: string | null;
    schedule_time?: string | null;
    capacity?: number | null;
  },
  roomsCatalog?: RoomOption[]
) {
  const roomOpt = findRoomOption(input.room_id, input.room, roomsCatalog);
  const roomId = roomOpt?.id || input.room_id || null;
  const roomName = input.room_id && roomOpt ? roomOpt.name : (input.room?.trim() || roomOpt?.name || 'قاعة 101');

  const capacity =
    input.capacity !== undefined && input.capacity !== null
      ? Number(input.capacity)
      : roomOpt?.capacity ?? 50;
  if (roomOpt && capacity > roomOpt.capacity) {
    throw new ValidationDomainError(
      `السعة المطلوبة للمقرر (${capacity} مقعد) تتجاوز السعة الاستيعابية للقاعة «${roomOpt.name}» (${roomOpt.capacity} مقعد).`
    );
  }

  const parsedDays = parseScheduleDays(input.schedule_days, input.schedule_day);
  const scheduleDays = parsedDays.length > 0 ? parsedDays : (['sun', 'tue'] as const);
  const scheduleDayLabel =
    input.schedule_days && input.schedule_days.length > 0
      ? formatScheduleDaysLabel([...scheduleDays])
      : input.schedule_day?.trim() || formatScheduleDaysLabel([...scheduleDays]);

  if ((input.start_time && !input.end_time) || (!input.start_time && input.end_time)) {
    throw new ValidationDomainError('يجب تحديد وقت البداية والنهاية معاً.');
  }

  const parsedTime = parseCourseTimeRange(input.start_time, input.end_time, input.schedule_time);
  if (input.start_time && input.end_time && !parsedTime) {
    throw new ValidationDomainError('وقت انتهاء المحاضرة يجب أن يكون بعد وقت البداية.');
  }

  const startTime = parsedTime?.start || '09:00';
  const endTime = parsedTime?.end || '10:30';
  const scheduleTimeLabel =
    input.start_time && input.end_time
      ? formatScheduleTimeLabel(startTime, endTime)
      : input.schedule_time?.trim() || formatScheduleTimeLabel(startTime, endTime);

  return {
    roomId,
    roomName,
    capacity,
    scheduleDays: [...scheduleDays],
    scheduleDaysJson: JSON.stringify(scheduleDays),
    scheduleDayLabel,
    startTime,
    endTime,
    scheduleTimeLabel,
  };
}

// Get all courses
export const getAllCourses = async (search?: string) => {
  try {
    let query = `
      SELECT 
        c.id,
        c.code,
        c.name,
        c.description,
        c.department,
        c.teacher_id,
        c.credit_hours,
        c.semester,
        c.capacity,
        c.room_id,
        c.schedule_days,
        c.start_time,
        c.end_time,
        c.schedule_day,
        c.schedule_time,
        c.room,
        u.name AS teacher_name,
        u.department AS teacher_department,
        u.academic_rank AS teacher_rank,
        COUNT(DISTINCT e.student_id) AS students_count,
        COUNT(DISTINCT l.id) AS lectures_count,
        c.created_at,
        c.updated_at
      FROM courses c
      LEFT JOIN users u ON c.teacher_id = u.id
      LEFT JOIN enrollments e ON c.id = e.course_id AND e.status = 'active'
      LEFT JOIN lectures l ON c.id = l.course_id AND l.deleted_at IS NULL
      WHERE c.deleted_at IS NULL
    `;
    const params: any[] = [];

    if (search) {
      query += ` AND (c.name LIKE ? OR c.code LIKE ? OR c.room LIKE ?)`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    query += ` GROUP BY c.id ORDER BY c.created_at DESC`;

    const [rows] = await pool.execute<any[]>(query, params);
    const roomsCatalog = await getRoomsCatalog(true);
    return rows.map((row) => mapCourseRow(row, roomsCatalog));
  } catch (error) {
    console.error('Error getting courses:', error);
    throw error;
  }
};

// Get course by ID
export const getCourseById = async (courseId: string) => {
  try {
    const [rows] = await pool.execute<any[]>(
      `SELECT 
        c.id,
        c.code,
        c.name,
        c.description,
        c.department,
        c.teacher_id,
        c.credit_hours,
        c.semester,
        c.capacity,
        c.room_id,
        c.schedule_days,
        c.start_time,
        c.end_time,
        c.schedule_day,
        c.schedule_time,
        c.room,
        u.name AS teacher_name,
        u.department AS teacher_department,
        u.academic_rank AS teacher_rank,
        c.created_at,
        c.updated_at
       FROM courses c
       LEFT JOIN users u ON c.teacher_id = u.id
       WHERE c.id = ? AND c.deleted_at IS NULL`,
      [courseId]
    );

    if (rows.length === 0) {
      return null;
    }

    const roomsCatalog = await getRoomsCatalog(true);
    const mapped = mapCourseRow(rows[0], roomsCatalog);

    const [enrollments] = await pool.execute<any[]>(
      `SELECT student_id FROM enrollments 
       WHERE course_id = ? AND status = 'active'`,
      [courseId]
    );

    return {
      ...mapped,
      students: enrollments.map((e: any) => e.student_id),
      students_count: enrollments.length,
    };
  } catch (error) {
    console.error('Error getting course:', error);
    throw error;
  }
};

// Create course
export const createCourse = async (courseData: CreateCourseRequest) => {
  try {
    const [existing] = await pool.execute<any[]>(
      `SELECT id FROM courses WHERE code = ? AND deleted_at IS NULL`,
      [courseData.code.toUpperCase()]
    );

    if (existing.length > 0) {
      throw new ValidationDomainError('Course code already exists');
    }

    if (courseData.teacher_id) {
      const [teacher] = await pool.execute<any[]>(
        `SELECT id FROM users WHERE id = ? AND role = 'teacher' AND deleted_at IS NULL`,
        [courseData.teacher_id]
      );

      if (teacher.length === 0) {
        throw new ValidationDomainError('Teacher not found');
      }
    }

    const [roomsCatalog, semestersCatalog, resolvedDept] = await Promise.all([
      getRoomsCatalog(true),
      getSemestersCatalog(),
      resolveDepartmentFromCatalog(courseData.department),
    ]);
    const defaultSemester =
      semestersCatalog.find((s) => s.isDefault)?.name || semestersCatalog[0]?.name || DEFAULT_SEMESTER;
    const semester = courseData.semester || defaultSemester;
    const department = resolvedDept.normalizedName;
    const creditHours = courseData.credit_hours ? Number(courseData.credit_hours) : 3;
    const sched = resolveStructuredSchedule(
      {
        room_id: courseData.room_id,
        room: courseData.room,
        schedule_days: courseData.schedule_days,
        schedule_day: courseData.schedule_day,
        start_time: courseData.start_time,
        end_time: courseData.end_time,
        schedule_time: courseData.schedule_time,
        capacity: courseData.capacity,
      },
      roomsCatalog
    );

    const [allCourseRows] = await pool.execute<any[]>(
      `SELECT id, code, name, teacher_id, semester, room_id, room, schedule_days, start_time, end_time, schedule_day, schedule_time
       FROM courses WHERE deleted_at IS NULL`
    );

    const conflicts = detectCourseScheduleConflicts(
      {
        code: courseData.code.toUpperCase(),
        name: courseData.name,
        teacher_id: courseData.teacher_id || null,
        semester,
        room_id: sched.roomId,
        room: sched.roomName,
        schedule_days: sched.scheduleDays,
        schedule_day: sched.scheduleDayLabel,
        start_time: sched.startTime,
        end_time: sched.endTime,
        schedule_time: sched.scheduleTimeLabel,
      },
      allCourseRows,
      roomsCatalog
    );

    if (conflicts.length > 0) {
      throw new ConflictError(conflicts[0].message, conflicts);
    }

    const courseId = `course_${Date.now()}`;

    await pool.execute(
      `INSERT INTO courses (
         id, code, name, department, teacher_id, description, credit_hours, semester, capacity,
         room_id, schedule_days, start_time, end_time, schedule_day, schedule_time, room
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        courseId,
        courseData.code.toUpperCase(),
        courseData.name.trim(),
        department,
        courseData.teacher_id || null,
        courseData.description || null,
        creditHours,
        semester,
        sched.capacity,
        sched.roomId,
        sched.scheduleDaysJson,
        sched.startTime,
        sched.endTime,
        sched.scheduleDayLabel,
        sched.scheduleTimeLabel,
        sched.roomName,
      ]
    );

    // Auto-create default grade items (Attendance 10%, Assignments 20%, Midterm 30%, Final 40%)
    await getGradeItems(courseId);
    return await getCourseById(courseId);
  } catch (error: any) {
    console.error('Error creating course:', error);
    throw error;
  }
};

// Update course
export const updateCourse = async (courseId: string, courseData: UpdateCourseRequest) => {
  try {
    const existing = await getCourseById(courseId);
    if (!existing) {
      throw new Error('Course not found');
    }

    if (courseData.code) {
      const [conflicts] = await pool.execute<any[]>(
        `SELECT id FROM courses 
         WHERE id != ? AND code = ? AND deleted_at IS NULL`,
        [courseId, courseData.code.toUpperCase()]
      );

      if (conflicts.length > 0) {
        throw new ValidationDomainError('Course code already exists');
      }
    }

    if (courseData.teacher_id) {
      const [teacher] = await pool.execute<any[]>(
        `SELECT id FROM users WHERE id = ? AND role = 'teacher' AND deleted_at IS NULL`,
        [courseData.teacher_id]
      );

      if (teacher.length === 0) {
        throw new ValidationDomainError('Teacher not found');
      }
    }

    const [roomsCatalog, semestersCatalog] = await Promise.all([
      getRoomsCatalog(true),
      getSemestersCatalog(),
    ]);
    const defaultSemester =
      semestersCatalog.find((s) => s.isDefault)?.name || semestersCatalog[0]?.name || DEFAULT_SEMESTER;

    const nextCode = courseData.code ? courseData.code.toUpperCase() : existing.code;
    const nextName = courseData.name !== undefined ? courseData.name.trim() : existing.name;
    const nextTeacherId = courseData.teacher_id !== undefined ? courseData.teacher_id || null : existing.teacher_id;
    const nextSemester = courseData.semester !== undefined ? courseData.semester || defaultSemester : existing.semester;
    const nextDepartment =
      courseData.department !== undefined
        ? (await resolveDepartmentFromCatalog(courseData.department)).normalizedName
        : existing.department;
    const nextCapacity =
      courseData.capacity !== undefined && courseData.capacity !== null ? Number(courseData.capacity) : existing.capacity;

    const sched = resolveStructuredSchedule(
      {
        room_id: courseData.room_id !== undefined ? courseData.room_id : existing.room_id,
        room: courseData.room !== undefined ? courseData.room : existing.room,
        schedule_days: courseData.schedule_days !== undefined ? courseData.schedule_days : existing.schedule_days,
        schedule_day: courseData.schedule_day !== undefined ? courseData.schedule_day : existing.schedule_day,
        start_time: courseData.start_time !== undefined ? courseData.start_time : existing.start_time,
        end_time: courseData.end_time !== undefined ? courseData.end_time : existing.end_time,
        schedule_time: courseData.schedule_time !== undefined ? courseData.schedule_time : existing.schedule_time,
        capacity: nextCapacity,
      },
      roomsCatalog
    );

    const [allCourseRows] = await pool.execute<any[]>(
      `SELECT id, code, name, teacher_id, semester, room_id, room, schedule_days, start_time, end_time, schedule_day, schedule_time
       FROM courses WHERE deleted_at IS NULL AND id != ?`,
      [courseId]
    );

    const scheduleConflicts = detectCourseScheduleConflicts(
      {
        id: courseId,
        code: nextCode,
        name: nextName,
        teacher_id: nextTeacherId,
        semester: nextSemester,
        room_id: sched.roomId,
        room: sched.roomName,
        schedule_days: sched.scheduleDays,
        schedule_day: sched.scheduleDayLabel,
        start_time: sched.startTime,
        end_time: sched.endTime,
        schedule_time: sched.scheduleTimeLabel,
      },
      allCourseRows,
      roomsCatalog
    );

    if (scheduleConflicts.length > 0) {
      throw new ConflictError(scheduleConflicts[0].message, scheduleConflicts);
    }

    await pool.execute(
      `UPDATE courses
       SET code = ?,
           name = ?,
           department = ?,
           teacher_id = ?,
           description = ?,
           credit_hours = ?,
           semester = ?,
           capacity = ?,
           room_id = ?,
           schedule_days = ?,
           start_time = ?,
           end_time = ?,
           schedule_day = ?,
           schedule_time = ?,
           room = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND deleted_at IS NULL`,
      [
        nextCode,
        nextName,
        nextDepartment,
        nextTeacherId,
        courseData.description !== undefined ? courseData.description || null : existing.description,
        courseData.credit_hours !== undefined && courseData.credit_hours !== null
          ? Number(courseData.credit_hours)
          : existing.credit_hours,
        nextSemester,
        sched.capacity,
        sched.roomId,
        sched.scheduleDaysJson,
        sched.startTime,
        sched.endTime,
        sched.scheduleDayLabel,
        sched.scheduleTimeLabel,
        sched.roomName,
        courseId,
      ]
    );

    return await getCourseById(courseId);
  } catch (error: any) {
    console.error('Error updating course:', error);
    throw error;
  }
};

// Delete course (soft delete and release unique course code)
export const deleteCourse = async (courseId: string) => {
  try {
    const [result] = await pool.execute<any>(
      `UPDATE courses
       SET deleted_at = CURRENT_TIMESTAMP,
           code = LEFT(CONCAT('DEL_', UNIX_TIMESTAMP(), '_', code), 30)
       WHERE id = ? AND deleted_at IS NULL`,
      [courseId]
    );

    if (result.affectedRows === 0) {
      throw new Error('Course not found');
    }

    return { success: true };
  } catch (error: any) {
    console.error('Error deleting course:', error);
    throw error;
  }
};

// Get courses by teacher ID
export const getCoursesByTeacherId = async (teacherId: string) => {
  try {
    const [rows] = await pool.execute<any[]>(
      `SELECT 
        c.id,
        c.code,
        c.name,
        c.description,
        c.department,
        c.teacher_id,
        c.credit_hours,
        c.semester,
        c.capacity,
        c.room_id,
        c.schedule_days,
        c.start_time,
        c.end_time,
        c.schedule_day,
        c.schedule_time,
        c.room,
        u.name AS teacher_name,
        u.department AS teacher_department,
        u.academic_rank AS teacher_rank,
        COUNT(DISTINCT e.student_id) AS students_count,
        COUNT(DISTINCT l.id) AS lectures_count,
        c.created_at,
        c.updated_at
      FROM courses c
      LEFT JOIN users u ON c.teacher_id = u.id
      LEFT JOIN enrollments e ON c.id = e.course_id AND e.status = 'active'
      LEFT JOIN lectures l ON c.id = l.course_id AND l.deleted_at IS NULL
      WHERE c.teacher_id = ? AND c.deleted_at IS NULL
      GROUP BY c.id ORDER BY c.created_at DESC`,
      [teacherId]
    );

    const roomsCatalog = await getRoomsCatalog(true);
    return rows.map((row) => mapCourseRow(row, roomsCatalog));
  } catch (error) {
    console.error('Error getting courses by teacher:', error);
    throw error;
  }
};

export const getCoursesByStudentId = async (studentId: string) => {
  try {
    const [rows] = await pool.execute<any[]>(
      `SELECT 
        c.id,
        c.code,
        c.name,
        c.description,
        c.department,
        c.teacher_id,
        c.credit_hours,
        c.semester,
        c.capacity,
        c.room_id,
        c.schedule_days,
        c.start_time,
        c.end_time,
        c.schedule_day,
        c.schedule_time,
        c.room,
        u.name AS teacher_name,
        u.department AS teacher_department,
        u.academic_rank AS teacher_rank,
        COUNT(DISTINCT e2.student_id) AS students_count,
        COUNT(DISTINCT l.id) AS lectures_count,
        c.created_at,
        c.updated_at
      FROM courses c
      LEFT JOIN users u ON c.teacher_id = u.id
      JOIN enrollments e ON c.id = e.course_id AND e.status = 'active'
      LEFT JOIN enrollments e2 ON c.id = e2.course_id AND e2.status = 'active'
      LEFT JOIN lectures l ON c.id = l.course_id AND l.deleted_at IS NULL
      WHERE e.student_id = ? AND c.deleted_at IS NULL
      GROUP BY c.id ORDER BY c.created_at DESC`,
      [studentId]
    );

    const roomsCatalog = await getRoomsCatalog(true);
    return rows.map((row) => mapCourseRow(row, roomsCatalog));
  } catch (error) {
    console.error('Error getting courses by student:', error);
    throw error;
  }
};

export const getEnrolledStudents = async (courseId: string) => {
  try {
    const [rows] = await pool.execute<any[]>(
      `SELECT u.id, u.name, u.email, u.student_id, u.academic_year,
              e.enrolled_at, e.enrolled_at AS enrollment_date, e.status
       FROM enrollments e
       JOIN users u ON e.student_id = u.id
       WHERE e.course_id = ? AND e.status = 'active'
       ORDER BY u.name ASC`,
      [courseId]
    );
    return rows;
  } catch (error) {
    console.error('Error getting enrolled students:', error);
    throw error;
  }
};
