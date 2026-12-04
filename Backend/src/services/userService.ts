import crypto from 'crypto';
import { pool } from '../config/database';
import { hashPassword } from './authService';
import { User } from '../types';
import { generateNextTeacherCode } from '../utils/academicCatalog';
import { getSemestersCatalog, resolveDepartmentFromCatalog } from './catalogService';

export interface CreateUserRequest {
  name: string;
  email: string;
  role: 'teacher' | 'student';
  student_id?: string | null;
  studentId?: string | null;
  teacher_code?: string | null;
  department?: string | null;
  academic_year?: string | null;
  academic_status?: 'active' | 'suspended' | 'graduated' | 'withdrawn' | null;
  academic_rank?: 'professor' | 'associate_prof' | 'assistant_prof' | 'lecturer' | 'ta' | null;
  employment_type?: 'full_time' | 'part_time' | null;
  admission_semester?: string | null;
  study_track?: 'regular' | 'parallel' | 'scholarship_50' | 'scholarship_100' | null;
  advisor_id?: string | null;
  national_id?: string | null;
  phone?: string | null;
  must_change_password?: boolean;
  total_tuition?: number | null;
  discount?: number | null;
  password?: string;
}

export interface UpdateUserRequest {
  name?: string;
  email?: string;
  role?: 'teacher' | 'student';
  student_id?: string | null;
  studentId?: string | null;
  teacher_code?: string | null;
  department?: string | null;
  academic_year?: string | null;
  academic_status?: 'active' | 'suspended' | 'graduated' | 'withdrawn' | null;
  academic_rank?: 'professor' | 'associate_prof' | 'assistant_prof' | 'lecturer' | 'ta' | null;
  employment_type?: 'full_time' | 'part_time' | null;
  admission_semester?: string | null;
  study_track?: 'regular' | 'parallel' | 'scholarship_50' | 'scholarship_100' | null;
  advisor_id?: string | null;
  national_id?: string | null;
  phone?: string | null;
  must_change_password?: boolean;
  avatar?: string | null;
  is_active?: boolean;
}

function mapUserRow(row: any): User & { studentId?: string | null; is_active?: boolean; created_at?: any } {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    student_id: row.student_id,
    studentId: row.student_id,
    teacher_code: row.teacher_code,
    department: row.department,
    academic_year: row.academic_year || null,
    academic_status: row.academic_status || 'active',
    academic_rank: row.academic_rank || null,
    employment_type: row.employment_type || null,
    admission_semester: row.admission_semester || null,
    study_track: row.study_track || 'regular',
    advisor_id: row.advisor_id || null,
    advisor_name: row.advisor_name || null,
    national_id: row.national_id || null,
    phone: row.phone || null,
    must_change_password: Boolean(row.must_change_password),
    avatar: row.avatar,
    is_active: row.is_active !== undefined ? Boolean(row.is_active) : true,
    is_frozen: Boolean(row.is_frozen),
    freeze_reason: row.freeze_reason || null,
    two_factor_enabled: row.two_factor_enabled !== undefined ? Boolean(row.two_factor_enabled) : undefined,
    created_at: row.created_at,
  };
}

// Get all users with filters
export const getAllUsers = async (filters?: {
  role?: 'teacher' | 'student' | 'all';
  search?: string;
}) => {
  try {
    let query = `
      SELECT u.id, u.name, u.email, u.role, u.student_id, u.teacher_code, u.department, u.academic_year,
             u.academic_status, u.academic_rank, u.employment_type, u.admission_semester, u.study_track,
             u.advisor_id, adv.name AS advisor_name, u.national_id, u.phone, u.must_change_password,
             u.avatar, u.is_active, u.is_frozen, u.freeze_reason, u.created_at
      FROM users u
      LEFT JOIN users adv ON u.advisor_id = adv.id AND adv.deleted_at IS NULL
      WHERE u.deleted_at IS NULL
    `;
    const params: any[] = [];

    if (filters?.role && filters.role !== 'all') {
      query += ` AND u.role = ?`;
      params.push(filters.role);
    }

    if (filters?.search) {
      query += ` AND (
        u.name LIKE ? OR 
        u.email LIKE ? OR 
        u.student_id LIKE ? OR
        u.teacher_code LIKE ? OR
        u.national_id LIKE ? OR
        u.department LIKE ?
      )`;
      const searchTerm = `%${filters.search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }

    query += ` ORDER BY u.created_at DESC`;

    const [rows] = await pool.execute<any[]>(query, params);
    return rows.map(mapUserRow);
  } catch (error) {
    console.error('Error getting users:', error);
    throw error;
  }
};

// Get user by ID
export const getUserById = async (userId: string): Promise<User | null> => {
  try {
    const [rows] = await pool.execute<any[]>(
      `SELECT u.id, u.name, u.email, u.role, u.student_id, u.teacher_code, u.department, u.academic_year,
              u.academic_status, u.academic_rank, u.employment_type, u.admission_semester, u.study_track,
              u.advisor_id, adv.name AS advisor_name, u.national_id, u.phone, u.must_change_password,
              u.avatar, u.is_active, u.is_frozen, u.freeze_reason, u.two_factor_enabled
       FROM users u
       LEFT JOIN users adv ON u.advisor_id = adv.id AND adv.deleted_at IS NULL
       WHERE u.id = ? AND u.deleted_at IS NULL`,
      [userId]
    );

    if (rows.length === 0) {
      return null;
    }

    return mapUserRow(rows[0]);
  } catch (error) {
    console.error('Error getting user:', error);
    throw error;
  }
};

// Create user
export const createUser = async (userData: CreateUserRequest) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const normalizedStudentId =
      userData.role === 'student'
        ? (userData.student_id ?? userData.studentId ?? null)?.trim() || null
        : null;
    const normalizedTeacherCodeInput =
      userData.role === 'teacher' ? userData.teacher_code?.trim() || null : null;
    const normalizedNationalId = userData.national_id?.trim() || null;
    const resolvedDepartment = await resolveDepartmentFromCatalog(userData.department);
    const normalizedDepartment = resolvedDepartment.normalizedName;

    const [existing] = await connection.execute<any[]>(
      `SELECT id, email, student_id, teacher_code, national_id FROM users 
       WHERE (
         email = ?
         OR (student_id = ? AND ? IS NOT NULL)
         OR (teacher_code = ? AND ? IS NOT NULL)
         OR (national_id = ? AND ? IS NOT NULL)
       )
       AND deleted_at IS NULL`,
      [
        userData.email.trim(),
        normalizedStudentId,
        normalizedStudentId,
        normalizedTeacherCodeInput,
        normalizedTeacherCodeInput,
        normalizedNationalId,
        normalizedNationalId,
      ]
    );

    if (existing.length > 0) {
      const hit = existing[0];
      if (normalizedNationalId && hit.national_id === normalizedNationalId) {
        throw new Error('الرقم الوطني مسجل مسبقاً لمستخدم آخر');
      }
      if (normalizedTeacherCodeInput && hit.teacher_code === normalizedTeacherCodeInput) {
        throw new Error('كود المحاضر مستخدم مسبقاً');
      }
      throw new Error('Email or student ID already exists');
    }

    if (!userData.password) {
      throw new Error('A secure password is required for new users');
    }
    const passwordHash = await hashPassword(userData.password);

    // Keep internal PK decoupled from mutable student_id / teacher_code
    const userId = `usr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

    let teacherCode: string | null = null;
    if (userData.role === 'teacher') {
      if (normalizedTeacherCodeInput) {
        teacherCode = normalizedTeacherCodeInput;
      } else {
        const [teacherRows] = await connection.execute<any[]>(
          `SELECT teacher_code FROM users WHERE teacher_code IS NOT NULL`
        );
        teacherCode = generateNextTeacherCode(teacherRows.map((r) => r.teacher_code));
      }
    }

    const academicYear = userData.role === 'student' ? userData.academic_year || 'السنة الأولى' : null;
    const academicStatus = userData.academic_status || 'active';
    const academicRank = userData.role === 'teacher' ? userData.academic_rank || 'assistant_prof' : null;
    const employmentType = userData.role === 'teacher' ? userData.employment_type || 'full_time' : null;
    let admissionSemester: string | null = null;
    if (userData.role === 'student') {
      if (userData.admission_semester) {
        admissionSemester = userData.admission_semester;
      } else {
        const semesters = await getSemestersCatalog();
        admissionSemester = semesters.find((s) => s.isDefault)?.name || 'خريف 2026';
      }
    }
    const studyTrack = userData.role === 'student' ? userData.study_track || 'regular' : 'regular';
    const advisorId = userData.role === 'student' ? userData.advisor_id || null : null;

    await connection.execute(
      `INSERT INTO users (
         id, name, email, password_hash, role, student_id, teacher_code, department, academic_year,
         academic_status, academic_rank, employment_type, admission_semester, study_track, advisor_id,
         national_id, phone, must_change_password, is_active
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        userData.name.trim(),
        userData.email.trim(),
        passwordHash,
        userData.role,
        normalizedStudentId,
        teacherCode,
        normalizedDepartment,
        academicYear,
        academicStatus,
        academicRank,
        employmentType,
        admissionSemester,
        studyTrack,
        advisorId,
        normalizedNationalId,
        userData.phone?.trim() || null,
        Boolean(userData.must_change_password),
        true,
      ]
    );

    // Auto-create financial ledger record for new students using specified or department tuition
    if (userData.role === 'student') {
      const deptDefault = resolvedDepartment.option?.defaultTuition ?? 3500;
      const discountVal =
        userData.discount !== undefined && userData.discount !== null
          ? Math.max(0, Number(userData.discount))
          : 0;
      const totalTuition =
        userData.total_tuition !== undefined && userData.total_tuition !== null
          ? Math.max(0, Number(userData.total_tuition))
          : Math.max(0, deptDefault - discountVal);
      const initialStatus = totalTuition <= 0 ? 'paid' : 'unpaid';

      await connection.execute(
        `INSERT INTO student_financials (student_id, student_name, student_number, total_tuition, paid_amount, discount, status, is_frozen)
         VALUES (?, ?, ?, ?, 0.00, ?, ?, FALSE)
         ON DUPLICATE KEY UPDATE
           student_name = VALUES(student_name),
           student_number = VALUES(student_number),
           total_tuition = VALUES(total_tuition),
           discount = VALUES(discount),
           status = VALUES(status)`,
        [userId, userData.name.trim(), normalizedStudentId || userId, totalTuition, discountVal, initialStatus]
      );
    }

    await connection.commit();
    return await getUserById(userId);
  } catch (error: any) {
    await connection.rollback();
    console.error('Error creating user:', error);
    throw error;
  } finally {
    connection.release();
  }
};

// Bulk create users (CSV / Excel import)
export const bulkCreateUsers = async (usersList: CreateUserRequest[]) => {
  const created: User[] = [];
  const failed: Array<{ index: number; name: string; email: string; error: string }> = [];

  for (let i = 0; i < usersList.length; i++) {
    const item = usersList[i];
    try {
      const u = await createUser(item);
      if (u) created.push(u);
    } catch (error: any) {
      failed.push({
        index: i + 1,
        name: item?.name || '',
        email: item?.email || '',
        error: error?.message || 'فشل إنشاء المستخدم',
      });
    }
  }

  return { created, failed };
};

// Update user
export const updateUser = async (userId: string, userData: UpdateUserRequest) => {
  try {
    const existing = await getUserById(userId);
    if (!existing) {
      throw new Error('User not found');
    }

    // Prevent switching role if linked academic or financial records exist
    if (userData.role && userData.role !== existing.role) {
      const [enrCountRows] = await pool.execute<any[]>(
        `SELECT COUNT(*) AS cnt FROM enrollments WHERE student_id = ?`,
        [userId]
      );
      const [crsCountRows] = await pool.execute<any[]>(
        `SELECT COUNT(*) AS cnt FROM courses WHERE teacher_id = ? AND deleted_at IS NULL`,
        [userId]
      );
      if ((enrCountRows[0]?.cnt || 0) > 0 || (crsCountRows[0]?.cnt || 0) > 0) {
        throw new Error('لا يمكن تغيير صفة المستخدم لوجود مقررات أو تسجيلات مرتبطة به');
      }
    }

    const normalizedStudentId =
      userData.student_id !== undefined ? userData.student_id : userData.studentId;
    const cleanStudentId = normalizedStudentId !== undefined ? normalizedStudentId?.trim() || null : undefined;
    const cleanTeacherCode = userData.teacher_code !== undefined ? userData.teacher_code?.trim() || null : undefined;
    const cleanNationalId = userData.national_id !== undefined ? userData.national_id?.trim() || null : undefined;

    if (userData.email || cleanStudentId || cleanTeacherCode || cleanNationalId) {
      const [conflicts] = await pool.execute<any[]>(
        `SELECT id, email, student_id, teacher_code, national_id FROM users 
         WHERE id != ? 
         AND (
           (email = ? AND ? IS NOT NULL)
           OR (student_id = ? AND ? IS NOT NULL)
           OR (teacher_code = ? AND ? IS NOT NULL)
           OR (national_id = ? AND ? IS NOT NULL)
         )
         AND deleted_at IS NULL`,
        [
          userId,
          userData.email || '',
          userData.email || null,
          cleanStudentId || '',
          cleanStudentId || null,
          cleanTeacherCode || '',
          cleanTeacherCode || null,
          cleanNationalId || '',
          cleanNationalId || null,
        ]
      );

      if (conflicts.length > 0) {
        const hit = conflicts[0];
        if (cleanNationalId && hit.national_id === cleanNationalId) {
          throw new Error('الرقم الوطني مسجل مسبقاً لمستخدم آخر');
        }
        if (cleanTeacherCode && hit.teacher_code === cleanTeacherCode) {
          throw new Error('كود المحاضر مستخدم مسبقاً');
        }
        throw new Error('Email or student ID already exists');
      }
    }

    const updates: string[] = [];
    const params: any[] = [];

    if (userData.name !== undefined) {
      updates.push('name = ?');
      params.push(userData.name.trim());
    }
    if (userData.email !== undefined) {
      updates.push('email = ?');
      params.push(userData.email.trim());
    }
    if (userData.role !== undefined) {
      updates.push('role = ?');
      params.push(userData.role);
    }
    if (cleanStudentId !== undefined) {
      updates.push('student_id = ?');
      params.push(cleanStudentId);
    }
    if (cleanTeacherCode !== undefined) {
      updates.push('teacher_code = ?');
      params.push(cleanTeacherCode);
    }
    if (userData.department !== undefined) {
      const resolvedDepartment = await resolveDepartmentFromCatalog(userData.department);
      updates.push('department = ?');
      params.push(resolvedDepartment.normalizedName);
    }
    if (userData.academic_year !== undefined) {
      updates.push('academic_year = ?');
      params.push(userData.academic_year || null);
    }
    if (userData.academic_status !== undefined) {
      updates.push('academic_status = ?');
      params.push(userData.academic_status || 'active');
    }
    if (userData.academic_rank !== undefined) {
      updates.push('academic_rank = ?');
      params.push(userData.academic_rank || null);
    }
    if (userData.employment_type !== undefined) {
      updates.push('employment_type = ?');
      params.push(userData.employment_type || null);
    }
    if (userData.admission_semester !== undefined) {
      updates.push('admission_semester = ?');
      params.push(userData.admission_semester || null);
    }
    if (userData.study_track !== undefined) {
      updates.push('study_track = ?');
      params.push(userData.study_track || 'regular');
    }
    if (userData.advisor_id !== undefined) {
      updates.push('advisor_id = ?');
      params.push(userData.advisor_id || null);
    }
    if (cleanNationalId !== undefined) {
      updates.push('national_id = ?');
      params.push(cleanNationalId);
    }
    if (userData.phone !== undefined) {
      updates.push('phone = ?');
      params.push(userData.phone?.trim() || null);
    }
    if (userData.must_change_password !== undefined) {
      updates.push('must_change_password = ?');
      params.push(Boolean(userData.must_change_password));
    }
    if (userData.avatar !== undefined) {
      updates.push('avatar = ?');
      params.push(userData.avatar || null);
    }
    if (userData.is_active !== undefined) {
      updates.push('is_active = ?');
      params.push(userData.is_active);
    }

    if (updates.length === 0) {
      return await getUserById(userId);
    }

    params.push(userId);

    await pool.execute(
      `UPDATE users SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND deleted_at IS NULL`,
      params
    );

    if (userData.name !== undefined || cleanStudentId !== undefined) {
      await pool.execute(
        `UPDATE student_financials
         SET student_name = COALESCE(?, student_name),
             student_number = COALESCE(?, student_number)
         WHERE student_id = ?`,
        [userData.name?.trim() || null, cleanStudentId || null, userId]
      );
    }

    return await getUserById(userId);
  } catch (error: any) {
    console.error('Error updating user:', error);
    throw error;
  }
};

// Delete user (soft delete and release unique identifiers for future re-registration)
export const deleteUser = async (userId: string) => {
  try {
    const [result] = await pool.execute<any>(
      `UPDATE users
       SET deleted_at = CURRENT_TIMESTAMP,
           is_active = FALSE,
           email = LEFT(CONCAT('del_', UNIX_TIMESTAMP(), '_', id, '_', email), 255),
           student_id = NULL,
           teacher_code = NULL,
           national_id = NULL
       WHERE id = ? AND deleted_at IS NULL`,
      [userId]
    );

    if (result.affectedRows === 0) {
      throw new Error('User not found');
    }

    return { success: true };
  } catch (error: any) {
    console.error('Error deleting user:', error);
    throw error;
  }
};

// Admin reset password
export const adminResetPassword = async (userId: string, newPassword: string) => {
  try {
    const existing = await getUserById(userId);
    if (!existing) {
      throw new Error('User not found');
    }
    const passwordHash = await hashPassword(newPassword);
    await pool.execute(
      `UPDATE users SET password_hash = ?, token_version = token_version + 1, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND deleted_at IS NULL`,
      [passwordHash, userId]
    );
    return { success: true };
  } catch (error: any) {
    console.error('Error resetting password:', error);
    throw error;
  }
};
