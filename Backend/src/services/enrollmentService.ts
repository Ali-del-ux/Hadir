import { pool } from '../config/database';
import {
  detectCourseScheduleConflicts,
  detectStudentCourseConflict,
} from '../utils/academicCatalog';
import { getRoomsCatalog } from './catalogService';
import { ConflictError } from './courseService';

// Assign teacher to course (strictly checks teacher timetable conflicts)
export const assignTeacher = async (courseId: string, teacherId: string) => {
  try {
    const [courseRows] = await pool.execute<any[]>(
      `SELECT id, code, name, semester, room_id, room, schedule_days, start_time, end_time, schedule_day, schedule_time
       FROM courses WHERE id = ? AND deleted_at IS NULL`,
      [courseId]
    );

    if (courseRows.length === 0) {
      throw new Error('Course not found');
    }

    const [teacher] = await pool.execute<any[]>(
      `SELECT id, name FROM users 
       WHERE id = ? AND role = 'teacher' AND deleted_at IS NULL AND is_active = 1`,
      [teacherId]
    );

    if (teacher.length === 0) {
      throw new Error('Teacher not found or inactive');
    }

    const [teacherCourses] = await pool.execute<any[]>(
      `SELECT id, code, name, teacher_id, semester, room_id, room, schedule_days, start_time, end_time, schedule_day, schedule_time
       FROM courses WHERE teacher_id = ? AND id != ? AND deleted_at IS NULL`,
      [teacherId, courseId]
    );

    const roomsCatalog = await getRoomsCatalog(true);
    const conflicts = detectCourseScheduleConflicts(
      { ...courseRows[0], teacher_id: teacherId },
      teacherCourses,
      roomsCatalog
    );
    if (conflicts.length > 0) {
      throw new ConflictError(conflicts[0].message, conflicts);
    }

    await pool.execute(
      `UPDATE courses SET teacher_id = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [teacherId, courseId]
    );

    return {
      success: true,
      teacher: {
        id: teacher[0].id,
        name: teacher[0].name,
      },
    };
  } catch (error: any) {
    console.error('Error assigning teacher:', error);
    throw error;
  }
};

// Enroll student in course (strictly checks capacity + student schedule overlap)
export const enrollStudent = async (courseId: string, studentId: string) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // 1. Check course exists and check capacity under lock
    const [courses] = await connection.execute<any[]>(
      `SELECT c.id, c.code, c.name, c.capacity, c.semester, c.room_id, c.room,
              c.schedule_days, c.start_time, c.end_time, c.schedule_day, c.schedule_time,
              (SELECT COUNT(*) FROM enrollments WHERE course_id = c.id AND status = 'active') as enrolled_count
       FROM courses c 
       WHERE c.id = ? AND c.deleted_at IS NULL FOR UPDATE`,
      [courseId]
    );

    if (courses.length === 0) {
      throw new Error('المقرر غير موجود');
    }

    const targetCourse = courses[0];
    const capacity = targetCourse.capacity;
    const enrolledCount = parseInt(targetCourse.enrolled_count, 10) || 0;
    if (capacity && enrolledCount >= capacity) {
      throw new Error('عذراً، هذا المقرر مكتمل السعة الاستيعابية');
    }

    // 2. Check student exists
    const [students] = await connection.execute<any[]>(
      `SELECT id, name FROM users 
       WHERE id = ? AND role = 'student' AND deleted_at IS NULL AND is_active = 1`,
      [studentId]
    );

    if (students.length === 0) {
      throw new Error('الطالب غير موجود أو حسابه غير مفعل');
    }

    // 3. Check if already enrolled (idempotent) or conflicts with another active course
    const [alreadyEnrolled] = await connection.execute<any[]>(
      `SELECT status FROM enrollments WHERE course_id = ? AND student_id = ?`,
      [courseId, studentId]
    );

    if (alreadyEnrolled.length === 0 || alreadyEnrolled[0].status !== 'active') {
      const [studentCourses] = await connection.execute<any[]>(
        `SELECT c.id, c.code, c.name, c.semester, c.room_id, c.room,
                c.schedule_days, c.start_time, c.end_time, c.schedule_day, c.schedule_time
         FROM enrollments e
         JOIN courses c ON e.course_id = c.id
         WHERE e.student_id = ? AND e.status = 'active' AND c.deleted_at IS NULL AND c.id != ?`,
        [studentId, courseId]
      );

      const studentConflict = detectStudentCourseConflict(targetCourse, studentCourses);
      if (studentConflict) {
        throw new ConflictError(studentConflict.message, [studentConflict]);
      }
    }

    // 4. Enroll or activate idempotently
    await connection.execute(
      `INSERT INTO enrollments (course_id, student_id, status)
       VALUES (?, ?, 'active')
       ON DUPLICATE KEY UPDATE status = 'active'`,
      [courseId, studentId]
    );

    await connection.commit();

    return {
      success: true,
      student: {
        id: students[0].id,
        name: students[0].name,
      },
    };
  } catch (error: any) {
    await connection.rollback();
    console.error('Error enrolling student:', error);
    throw error;
  } finally {
    connection.release();
  }
};

// Unenroll student from course
export const unenrollStudent = async (courseId: string, studentId: string) => {
  try {
    const [result] = await pool.execute<any>(
      `UPDATE enrollments SET status = 'dropped'
       WHERE course_id = ? AND student_id = ? AND status = 'active'`,
      [courseId, studentId]
    );

    if (result.affectedRows === 0) {
      throw new Error('Enrollment not found');
    }

    return { success: true };
  } catch (error: any) {
    console.error('Error unenrolling student:', error);
    throw error;
  }
};

// Get course enrollments
export const getCourseEnrollments = async (courseId: string) => {
  try {
    const [enrollments] = await pool.execute<any[]>(
      `SELECT 
        e.student_id,
        u.name AS student_name,
        u.email AS student_email,
        u.student_id AS student_number,
        e.enrolled_at,
        e.status
       FROM enrollments e
       JOIN users u ON e.student_id = u.id
       WHERE e.course_id = ? AND e.status = 'active'
       ORDER BY e.enrolled_at DESC`,
      [courseId]
    );

    return enrollments;
  } catch (error) {
    console.error('Error getting enrollments:', error);
    throw error;
  }
};

// Bulk enroll students
export const bulkEnrollStudents = async (courseId: string, studentIds: string[]) => {
  try {
    const [course] = await pool.execute<any[]>(
      `SELECT id FROM courses WHERE id = ? AND deleted_at IS NULL`,
      [courseId]
    );

    if (course.length === 0) {
      throw new Error('Course not found');
    }

    const results = {
      success: [] as string[],
      failed: [] as { studentId: string; error: string }[],
    };

    for (const studentId of studentIds) {
      try {
        await enrollStudent(courseId, studentId);
        results.success.push(studentId);
      } catch (error: any) {
        results.failed.push({
          studentId,
          error: error.message,
        });
      }
    }

    return results;
  } catch (error: any) {
    console.error('Error bulk enrolling students:', error);
    throw error;
  }
};
