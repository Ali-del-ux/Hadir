export type UserRole = 'admin' | 'teacher' | 'student';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  student_id?: string | null;
  teacher_code?: string | null;
  department?: string | null;
  academic_year?: string | null;
  academic_status?: 'active' | 'suspended' | 'graduated' | 'withdrawn' | null;
  academic_rank?: 'professor' | 'associate_prof' | 'assistant_prof' | 'lecturer' | 'ta' | null;
  employment_type?: 'full_time' | 'part_time' | null;
  admission_semester?: string | null;
  study_track?: 'regular' | 'parallel' | 'scholarship_50' | 'scholarship_100' | null;
  advisor_id?: string | null;
  advisor_name?: string | null;
  national_id?: string | null;
  phone?: string | null;
  must_change_password?: boolean;
  avatar?: string | null;
  is_active?: boolean;
  is_frozen?: boolean;
  freeze_reason?: string | null;
  two_factor_enabled?: boolean;
  // Legacy camelCase aliases kept for compatibility
  studentId?: string;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  department?: string | null;
  semester?: string | null;
  capacity?: number | null;
  teacher_id?: string;
  teacher_name?: string;
  teacher_department?: string;
  teacher_rank?: string | null;
  students_count?: number;
  lectures_count?: number;
  credit_hours?: number;
  room_id?: string | null;
  room?: string;
  schedule_days?: string[];
  schedule_day?: string;
  start_time?: string | null;
  end_time?: string | null;
  schedule_time?: string;
  description?: string;
  created_at?: string;
  updated_at?: string;
}

export interface AttendanceSession {
  id: string;
  course_id: string;
  course_name: string;
  course_code: string;
  date: string;
  time: string;
  qr_code: string;
  status: 'active' | 'closed';
  created_by: string;
  created_at: string;
  closed_at: string | null;
  attendees_count: number;
}

export interface StudentAttendanceSummary {
  courseId: string;
  course_name: string;
  totalLectures: number;
  attendedLectures: number;
  percentage: number;
}

export interface AttendanceRecord {
  id: number;
  session_id: string;
  student_id: string;
  student_name: string;
  student_email: string;
  student_number: string | null;
  attendance_time: string;
  method: 'qr' | 'manual';
  courseId: string;
  course_name: string;
  course_code: string;
  date: string;
  time: string;
}

export interface Lecture {
  id: string;
  course_id: string;
  course_name?: string;
  course_code?: string;
  title: string;
  date: string;
  file_url?: string | null;
  file_name?: string | null;
  file_size?: string | null;
  file_type?: string | null;
  created_at?: string;
  updated_at?: string;
  // Frontend mapped aliases
  courseId?: string;
  fileUrl?: string;
  fileSize?: string;
  fileType?: string;
}

export interface Assignment {
  id: string;
  title: string;
  description?: string;
  status: 'pending' | 'submitted' | 'graded' | 'missed';
  grade?: string;
  feedback?: string;
  percentage?: number;
  max_score?: number;

  // Backend snake_case properties (primary)
  course_id?: string;
  course_name?: string;
  course_code?: string;
  due_date?: string;
  file_url?: string | null;
  file_name?: string | null;
  created_at?: string;
  updated_at?: string;
  submitted_count?: number;
  total_students?: number;
  graded_count?: number;

  // Frontend mapped aliases
  courseId?: string;
  courseCode?: string;
  dueDate?: string;
  submittedCount?: number;
  totalStudents?: number;
}

export interface Grade {
  id: string;
  courseId: string;
  courseName: string;
  studentId: string;
  grade: string;
  percentage: number;
}
