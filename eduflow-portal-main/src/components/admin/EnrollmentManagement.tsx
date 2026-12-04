import { useState, useMemo, useEffect } from 'react';
import { GraduationCap, BookOpen, Check, Plus, Clock, MapPin, AlertTriangle } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Course, User } from '@/types';
import { useToast } from '@/hooks/use-toast';
import { api } from '@/lib/api';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAcademicCatalog } from '@/hooks/useAcademicCatalog';
import {
  detectCourseScheduleConflicts,
  doCoursesOverlap,
  formatScheduleDaysLabel,
  formatScheduleTimeLabel,
  parseScheduleDays,
} from '@/config/academicCatalog';

interface EnrollmentManagementProps {
  onBack: () => void;
}

export function EnrollmentManagement({ onBack }: EnrollmentManagementProps) {
  const { rooms } = useAcademicCatalog();
  const [courses, setCourses] = useState<Course[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [overlappingCourseEnrollments, setOverlappingCourseEnrollments] = useState<
    Array<{ course: Course; studentIds: Set<string> }>
  >([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (selectedCourse) {
      fetchEnrollments();
      fetchOverlappingEnrollments(selectedCourse, courses);
    } else {
      setEnrollments([]);
      setOverlappingCourseEnrollments([]);
    }
  }, [selectedCourse?.id, courses.length]);

  const fetchData = async () => {
    try {
      const [coursesRes, usersRes] = await Promise.all([
        api.get('/admin/courses'),
        api.get('/admin/users'),
      ]);
      const loadedCourses: Course[] = coursesRes.data || [];
      setCourses(loadedCourses);
      setUsers(usersRes.data || []);
      if (selectedCourse) {
        const refreshed = loadedCourses.find((c) => c.id === selectedCourse.id);
        if (refreshed) setSelectedCourse(refreshed);
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
      toast({
        title: 'خطأ',
        description: 'فشل في تحميل البيانات',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchEnrollments = async () => {
    if (!selectedCourse) return;
    try {
      const response = await api.get(`/admin/courses/${selectedCourse.id}/enrollments`);
      setEnrollments(response.data || []);
    } catch (error) {
      console.error('Failed to fetch enrollments:', error);
    }
  };

  const fetchOverlappingEnrollments = async (target: Course, allCourses: Course[]) => {
    const overlapping = allCourses.filter(
      (c) => c.id !== target.id && doCoursesOverlap(target, c).overlaps
    );
    if (overlapping.length === 0) {
      setOverlappingCourseEnrollments([]);
      return;
    }
    try {
      const results = await Promise.all(
        overlapping.map(async (c) => {
          const res = await api.get(`/admin/courses/${c.id}/enrollments`).catch(() => ({ data: [] }));
          const ids = new Set<string>(
            (res.data || []).map((e: any) => String(e.student_id || e.studentId || e.id))
          );
          return { course: c, studentIds: ids };
        })
      );
      setOverlappingCourseEnrollments(results);
    } catch {
      setOverlappingCourseEnrollments([]);
    }
  };

  const teachers = useMemo(() => users.filter((u) => u.role === 'teacher'), [users]);
  const students = useMemo(() => users.filter((u) => u.role === 'student'), [users]);

  const getStudentConflictCourse = (studentId: string): Course | null => {
    for (const item of overlappingCourseEnrollments) {
      if (item.studentIds.has(studentId)) return item.course;
    }
    return null;
  };

  const handleAssignTeacher = async (teacherId: string) => {
    if (!selectedCourse) return;

    const teacher = teachers.find((t) => t.id === teacherId);
    if (!teacher) return;

    try {
      await api.post(`/admin/courses/${selectedCourse.id}/assign-teacher`, { teacher_id: teacherId });

      setCourses((prev) =>
        prev.map((c) =>
          c.id === selectedCourse.id
            ? { ...c, teacher_id: teacherId, teacher_name: teacher.name }
            : c
        )
      );
      setSelectedCourse({ ...selectedCourse, teacher_id: teacherId, teacher_name: teacher.name });

      toast({
        title: 'تم التعيين',
        description: `تم تعيين ${teacher.name} كمعلم للمقرر`,
      });
    } catch (error: any) {
      toast({
        title: 'تعارض في جدول المحاضر',
        description: error.message || 'فشل في تعيين المعلم',
        variant: 'destructive',
      });
    }
  };

  const handleToggleStudent = async (studentId: string) => {
    if (!selectedCourse) return;

    const isEnrolled = enrollments.some(
      (e) => e.student_id === studentId || e.studentId === studentId || e.id === studentId
    );
    const student = students.find((s) => s.id === studentId);

    if (!isEnrolled) {
      const conflictCourse = getStudentConflictCourse(studentId);
      if (conflictCourse) {
        toast({
          title: 'تعارض زمني في جدول الطالب',
          description: `الطالب ${student?.name} مسجل بالفعل في مقرر «${conflictCourse.name}» (${conflictCourse.code}) في نفس التوقيت.`,
          variant: 'destructive',
        });
        return;
      }
    }

    try {
      if (isEnrolled) {
        await api.delete(`/admin/courses/${selectedCourse.id}/enroll/${studentId}`);
        toast({
          title: 'تم إلغاء التسجيل',
          description: `${student?.name} تم إلغاء تسجيله من المقرر`,
        });
      } else {
        await api.post(`/admin/courses/${selectedCourse.id}/enroll`, { student_id: studentId });
        toast({
          title: 'تم التسجيل',
          description: `${student?.name} تم تسجيله في المقرر`,
        });
      }
      fetchEnrollments();
      fetchData();
    } catch (error: any) {
      toast({
        title: 'تعذر تحديث التسجيل',
        description: error.message || 'فشل في تحديث التسجيل',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6 animate-slideUp">
      {loading ? (
        <div className="text-center py-8">جاري التحميل...</div>
      ) : (
        <div className="space-y-5">
          <PageHeader
            title="إدارة التسجيل الأكاديمي"
            subtitle="تعيين المحاضرين وتسجيل الطلبة مع فحص السعة ومنع تعارض الجداول"
            onBack={onBack}
          />

          {/* Course Selection */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">اختر المقرر</label>
            <Select
              value={selectedCourse?.id || ''}
              onValueChange={(value) => setSelectedCourse(courses.find((c) => c.id === value) || null)}
            >
              <SelectTrigger>
                <SelectValue placeholder="اختر مقرراً..." />
              </SelectTrigger>
              <SelectContent>
                {courses.map((course) => (
                  <SelectItem key={course.id} value={course.id}>
                    {course.code} - {course.name} ({course.schedule_day || 'غير مجدول'})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedCourse && (
            <div className="space-y-6">
              {/* Selected Course Info */}
              <div className="bg-card p-4 rounded-2xl border border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold">
                    {selectedCourse.code.split('-')[0]}
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground">{selectedCourse.name}</h3>
                    <p className="text-xs text-muted-foreground font-mono">
                      {selectedCourse.code} {selectedCourse.semester ? `• ${selectedCourse.semester}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-lg bg-muted/60 border border-border/50 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-indigo-500" />
                    {formatScheduleDaysLabel(parseScheduleDays(selectedCourse.schedule_days, selectedCourse.schedule_day))} •{' '}
                    {selectedCourse.start_time && selectedCourse.end_time
                      ? formatScheduleTimeLabel(selectedCourse.start_time, selectedCourse.end_time)
                      : selectedCourse.schedule_time}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-muted/60 border border-border/50 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-emerald-500" />
                    {selectedCourse.room || 'قاعة 101'}
                  </span>
                </div>
              </div>

              {/* Assign Teacher */}
              <div className="bg-card p-4 rounded-2xl border border-border/60 space-y-3">
                <h4 className="font-bold text-foreground flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-primary" />
                  تعيين المحاضر (مع فحص تعارض جدول التدريس)
                </h4>
                <Select
                  value={selectedCourse.teacher_id || (selectedCourse as any).teacherId || ''}
                  onValueChange={handleAssignTeacher}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="اختر معلماً..." />
                  </SelectTrigger>
                  <SelectContent>
                    {teachers.map((teacher) => {
                      const tConflicts = detectCourseScheduleConflicts(
                        { ...selectedCourse, teacher_id: teacher.id },
                        courses,
                        rooms
                      ).filter((cf) => cf.type === 'teacher');
                      return (
                        <SelectItem key={teacher.id} value={teacher.id}>
                          {teacher.name}
                          {tConflicts.length > 0 ? ` ⚠️ متعارض مع ${tConflicts[0].conflictingCourseCode}` : ''}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                {(selectedCourse.teacher_name || (selectedCourse as any).teacherName) && (
                  <p className="text-xs text-success flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    المحاضر الحالي: {selectedCourse.teacher_name || (selectedCourse as any).teacherName}
                  </p>
                )}
              </div>

              {/* Enroll Students */}
              <div className="bg-card p-4 rounded-2xl border border-border/60 space-y-3">
                <h4 className="font-bold text-foreground flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-success" />
                  تسجيل الطلاب
                  <span className="text-xs text-muted-foreground mr-auto font-mono">
                    {enrollments.length} / {selectedCourse.capacity || 50} مقعد
                  </span>
                </h4>
                <div className="space-y-2">
                  {students.map((student) => {
                    const isEnrolled = enrollments.some(
                      (e) => e.student_id === student.id || e.studentId === student.id || e.id === student.id
                    );
                    const conflictCourse = !isEnrolled ? getStudentConflictCourse(student.id) : null;
                    const isCourseFull = !isEnrolled && enrollments.length >= (selectedCourse.capacity || 50);

                    return (
                      <div
                        key={student.id}
                        onClick={() => handleToggleStudent(student.id)}
                        className={`p-3 rounded-xl border transition-all flex justify-between items-center ${
                          isEnrolled
                            ? 'bg-success/10 border-success/30 cursor-pointer'
                            : conflictCourse || isCourseFull
                            ? 'bg-destructive/5 border-destructive/25 cursor-not-allowed opacity-80'
                            : 'bg-muted/30 border-border/50 hover:bg-muted/50 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center ${
                              isEnrolled
                                ? 'bg-success text-success-foreground'
                                : conflictCourse
                                ? 'bg-destructive/15 text-destructive'
                                : 'bg-muted text-muted-foreground'
                            }`}
                          >
                            {isEnrolled ? (
                              <Check className="w-4 h-4" />
                            ) : conflictCourse ? (
                              <AlertTriangle className="w-4 h-4" />
                            ) : (
                              <Plus className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-sm text-foreground">{student.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {student.student_id || student.studentId || student.email}
                              {student.department ? ` • ${student.department}` : ''}
                            </p>
                          </div>
                        </div>

                        {isEnrolled ? (
                          <span className="text-xs font-bold text-success">مسجل</span>
                        ) : conflictCourse ? (
                          <span className="text-[11px] font-bold text-destructive">
                            تعارض مع {conflictCourse.code}
                          </span>
                        ) : isCourseFull ? (
                          <span className="text-[11px] font-bold text-amber-600">الشعبة ممتلئة</span>
                        ) : (
                          <span className="text-xs font-medium text-muted-foreground">غير مسجل</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
