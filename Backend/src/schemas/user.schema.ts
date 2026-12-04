import { z } from 'zod';

const SAFE_STRING_REGEX = /^[\p{L}\p{N}\s.,@%/\-_()]+$/u;
const SAFE_STRING_MSG = 'Input contains invalid symbols. Only letters, numbers, and (.,@%/-_()) are allowed';

const safeString = z.string().regex(SAFE_STRING_REGEX, SAFE_STRING_MSG);
const phoneString = z.string().regex(/^[+\d\s\-()]{6,30}$/, 'Invalid phone number format');

const userRoleEnum = z.enum(['teacher', 'student']);
const academicStatusEnum = z.enum(['active', 'suspended', 'graduated', 'withdrawn']);
const academicRankEnum = z.enum(['professor', 'associate_prof', 'assistant_prof', 'lecturer', 'ta']);
const employmentTypeEnum = z.enum(['full_time', 'part_time']);
const studyTrackEnum = z.enum(['regular', 'parallel', 'scholarship_50', 'scholarship_100']);

const createUserBodyObject = z.object({
  name: safeString.min(2, 'Name must be at least 2 characters').max(100, 'Name is too long'),
  email: safeString.email('Invalid email address').max(120, 'Email is too long'),
  role: userRoleEnum,
  student_id: safeString.max(50, 'Student ID is too long').optional().nullable(),
  studentId: safeString.max(50, 'Student ID is too long').optional().nullable(),
  teacher_code: safeString.max(20, 'Teacher code is too long').optional().nullable(),
  department: safeString.max(100, 'Department is too long').optional().nullable(),
  academic_year: safeString.max(50, 'Academic year is too long').optional().nullable(),
  academic_status: academicStatusEnum.optional().nullable(),
  academic_rank: academicRankEnum.optional().nullable(),
  employment_type: employmentTypeEnum.optional().nullable(),
  admission_semester: safeString.max(50).optional().nullable(),
  study_track: studyTrackEnum.optional().nullable(),
  advisor_id: safeString.max(50).optional().nullable(),
  national_id: safeString.max(50).optional().nullable(),
  phone: phoneString.optional().nullable().or(z.literal('')),
  must_change_password: z.boolean().optional(),
  total_tuition: z.coerce.number().min(0).max(200000).optional().nullable(),
  discount: z.coerce.number().min(0).max(200000).optional().nullable(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100, 'Password is too long').optional(),
});

export const createUserSchema = z.object({
  body: createUserBodyObject.strip(),
});

export const bulkCreateUsersSchema = z.object({
  body: z.object({
    users: z.array(createUserBodyObject.strip()).min(1, 'At least one user is required').max(500, 'Maximum 500 users per batch'),
  }).strict(),
});

export const updateUserSchema = z.object({
  body: z.object({
    id: z.string().optional(),
    name: safeString.min(2, 'Name must be at least 2 characters').max(100, 'Name is too long').optional(),
    email: safeString.email('Invalid email address').max(120, 'Email is too long').optional(),
    role: userRoleEnum.optional(),
    student_id: safeString.max(50, 'Student ID is too long').optional().nullable(),
    studentId: safeString.max(50, 'Student ID is too long').optional().nullable(),
    teacher_code: safeString.max(20, 'Teacher code is too long').optional().nullable(),
    department: safeString.max(100, 'Department is too long').optional().nullable(),
    academic_year: safeString.max(50, 'Academic year is too long').optional().nullable(),
    academic_status: academicStatusEnum.optional().nullable(),
    academic_rank: academicRankEnum.optional().nullable(),
    employment_type: employmentTypeEnum.optional().nullable(),
    admission_semester: safeString.max(50).optional().nullable(),
    study_track: studyTrackEnum.optional().nullable(),
    advisor_id: safeString.max(50).optional().nullable(),
    national_id: safeString.max(50).optional().nullable(),
    phone: phoneString.optional().nullable().or(z.literal('')),
    must_change_password: z.boolean().optional(),
    is_active: z.boolean().optional(),
    is_frozen: z.boolean().optional(),
    freeze_reason: z.string().max(255).optional().nullable(),
    avatar: z.string().max(255).optional().nullable(),
    created_at: z.string().optional().nullable(),
    updated_at: z.string().optional().nullable(),
  }).strip(),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    password: z.string().min(6, 'Password must be at least 6 characters').max(100, 'Password is too long').optional(),
    newPassword: z.string().min(6, 'Password must be at least 6 characters').max(100, 'Password is too long').optional(),
  }).refine((data) => Boolean(data.password || data.newPassword), {
    message: 'Password must be at least 6 characters',
  }),
});

export const getUsersSchema = z.object({
  query: z.object({
    role: z.enum(['teacher', 'student', 'all']).optional(),
    search: safeString.max(50, 'Search query is too long').optional(),
  }).strict(),
});
