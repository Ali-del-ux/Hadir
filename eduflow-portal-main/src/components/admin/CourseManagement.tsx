import { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  Plus,
  Trash2,
  Edit2,
  Search,
  Users,
  MapPin,
  Clock,
  Calendar,
  AlertTriangle,
  LayoutGrid,
  TableProperties,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/shared/PageHeader';
import { Course, User } from '@/types';
import { useToast } from '@/hooks/use-toast';
import { api } from '@/lib/api';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DAY_PRESETS,
  DEFAULT_SEMESTER,
  DEPARTMENTS_CATALOG,
  DepartmentOption,
  ROOMS_CATALOG,
  RoomOption,
  SEMESTERS_CATALOG,
  SemesterOption,
  TIME_SLOTS_CATALOG,
  WEEK_DAYS_CATALOG,
  WeekDayKey,
  detectCourseScheduleConflicts,
  findRoomOption,
  formatScheduleDaysLabel,
  formatScheduleTimeLabel,
  formatTeacherDisplayName,
  parseCourseTimeRange,
  parseScheduleDays,
} from '@/config/academicCatalog';
import { useAcademicCatalog } from '@/hooks/useAcademicCatalog';

interface CourseManagementProps {
  onBack: () => void;
  onOpenCatalog?: () => void;
}

export function CourseManagement({ onBack, onOpenCatalog }: CourseManagementProps) {
  const { activeDepartments, activeRooms, activeSemesters, defaultSemester } = useAcademicCatalog();
  const [courses, setCourses] = useState<Course[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'timetable'>('cards');
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchCourses();
    fetchUsers();
  }, [searchQuery]);

  const fetchUsers = async () => {
    try {
      const response = await api.get('/admin/users?role=teacher');
      setUsers(response.data || []);
    } catch (error) {
      console.error('Failed to fetch teachers:', error);
    }
  };

  const fetchCourses = async () => {
    try {
      const params = searchQuery.trim() ? `?search=${encodeURIComponent(searchQuery.trim())}` : '';
      const response = await api.get(`/admin/courses${params}`);
      setCourses(response.data || []);
    } catch (error) {
      console.error('Failed to fetch courses:', error);
      setCourses([]);
      toast({
        title: 'خطأ',
        description: 'فشل في تحميل المقررات من الخادم',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (courseId: string) => {
    const course = courses.find((c) => c.id === courseId);
    const name = course?.name || 'المقرر';
    const ok = window.confirm(`هل أنت متأكد من حذف المقرر ${name}؟`);
    if (!ok) return;

    try {
      await api.delete(`/admin/courses/${courseId}`);
      setCourses(courses.filter((c) => c.id !== courseId));
      toast({
        title: 'تم الحذف',
        description: `${name} تم حذفه بنجاح`,
      });
    } catch (error) {
      toast({
        title: 'خطأ',
        description: 'فشل في حذف المقرر',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <PageHeader
          title="إدارة المقررات وبناء الجدول الدراسي"
          subtitle={`${courses.length} مقرر معتمد • جدولة مهيكلة خالية من التعارضات`}
          onBack={onBack}
        />
        <div className="flex items-center gap-2 flex-wrap">
          {onOpenCatalog && (
            <Button variant="outline" size="sm" onClick={onOpenCatalog} className="gap-1.5 rounded-xl">
              <Building2 className="w-4 h-4 text-primary" />
              الأقسام والقاعات
            </Button>
          )}
          <div className="flex rounded-xl border border-border bg-card p-1">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                viewMode === 'cards' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              البطاقات
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timetable')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                viewMode === 'timetable' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <TableProperties className="w-3.5 h-3.5" />
              الجدول العام
            </button>
          </div>
          <AddCourseDialog
            existingCourses={courses}
            teachers={users}
            departments={activeDepartments}
            rooms={activeRooms}
            semesters={activeSemesters}
            defaultSemester={defaultSemester}
            onAdd={(course) => setCourses((prev) => [course, ...prev])}
          />
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="البحث برمز المقرر، الاسم، أو القاعة..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pr-10"
        />
      </div>

      {/* Courses List or Weekly Timetable */}
      <div className="space-y-3">
        {loading ? (
          <div className="text-center py-12 text-muted-foreground text-sm">جاري تحميل المقررات...</div>
        ) : courses.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-card rounded-2xl border border-dashed border-border">
            لا توجد مقررات دراسية مضافة
          </div>
        ) : viewMode === 'timetable' ? (
          <AdminWeeklyTimetable courses={courses} onSelectCourse={setEditingCourse} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {courses.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                onDelete={() => handleDelete(course.id)}
                onEdit={() => setEditingCourse(course)}
              />
            ))}
          </div>
        )}

        {editingCourse && (
          <EditCourseDialog
            course={editingCourse}
            existingCourses={courses}
            teachers={users}
            departments={activeDepartments}
            rooms={activeRooms}
            semesters={activeSemesters}
            defaultSemester={defaultSemester}
            onClose={() => setEditingCourse(null)}
            onUpdated={(saved) => {
              setCourses((prev) => prev.map((c) => (c.id === saved.id ? saved : c)));
              setEditingCourse(null);
            }}
          />
        )}
      </div>
    </div>
  );
}

function AdminWeeklyTimetable({ courses, onSelectCourse }: { courses: Course[]; onSelectCourse: (c: Course) => void }) {
  const timeRows = useMemo(() => {
    const slotMap = new Map<string, { id: string; start: string; end: string; startMin: number; label: string }>();
    for (const s of TIME_SLOTS_CATALOG.slice(0, 5)) {
      const parsed = parseCourseTimeRange(s.start, s.end);
      slotMap.set(s.id, { id: s.id, start: s.start, end: s.end, startMin: parsed?.startMin || 0, label: s.label });
    }
    for (const c of courses) {
      const tr = parseCourseTimeRange(c.start_time, c.end_time, c.schedule_time);
      if (tr) {
        const id = `${tr.start}-${tr.end}`;
        if (!slotMap.has(id)) {
          slotMap.set(id, {
            id,
            start: tr.start,
            end: tr.end,
            startMin: tr.startMin,
            label: formatScheduleTimeLabel(tr.start, tr.end),
          });
        }
      }
    }
    return Array.from(slotMap.values()).sort((a, b) => a.startMin - b.startMin);
  }, [courses]);

  return (
    <div className="bg-card rounded-2xl border border-border/70 overflow-x-auto shadow-sm">
      <table className="w-full min-w-[780px] text-right border-collapse text-xs">
        <thead>
          <tr className="bg-muted/60 border-b border-border">
            <th className="p-3 font-extrabold text-muted-foreground w-36">الفترة الزمنية</th>
            {WEEK_DAYS_CATALOG.map((d) => (
              <th key={d.key} className="p-3 font-extrabold text-foreground text-center border-r border-border/50">
                {d.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {timeRows.map((slot) => (
            <tr key={slot.id} className="border-b border-border/50 last:border-b-0">
              <td className="p-3 font-mono font-bold text-[11px] text-muted-foreground bg-muted/20 align-top">
                {slot.label}
              </td>
              {WEEK_DAYS_CATALOG.map((day) => {
                const cellCourses = courses.filter((c) => {
                  const days = parseScheduleDays(c.schedule_days, c.schedule_day);
                  const tr = parseCourseTimeRange(c.start_time, c.end_time, c.schedule_time);
                  return days.includes(day.key) && tr && `${tr.start}-${tr.end}` === slot.id;
                });
                return (
                  <td key={day.key} className="p-2 border-r border-border/40 align-top min-w-[130px]">
                    <div className="space-y-1.5">
                      {cellCourses.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onSelectCourse(c)}
                          className="w-full text-right p-2 rounded-xl bg-primary/10 hover:bg-primary/20 border border-primary/25 transition-colors space-y-0.5"
                        >
                          <div className="font-mono font-extrabold text-[11px] text-primary">{c.code}</div>
                          <div className="font-bold text-foreground line-clamp-1">{c.name}</div>
                          <div className="text-[10px] text-muted-foreground truncate">{c.room}</div>
                          <div className="text-[10px] text-muted-foreground truncate">
                            {formatTeacherDisplayName(c.teacher_name, c.teacher_rank)}
                          </div>
                        </button>
                      ))}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface CourseCardProps {
  course: Course;
  onDelete: () => void;
  onEdit?: () => void;
}

function CourseCard({ course, onDelete, onEdit }: CourseCardProps) {
  const days = parseScheduleDays(course.schedule_days, course.schedule_day);
  const daysDisplay = formatScheduleDaysLabel(days);
  const timeDisplay =
    course.start_time && course.end_time
      ? formatScheduleTimeLabel(course.start_time, course.end_time)
      : course.schedule_time || '09:00 ص - 10:30 ص';

  return (
    <div className="bg-card p-5 rounded-2xl shadow-sm border border-border/70 hover:border-primary/40 hover:shadow-md transition-all flex flex-col justify-between space-y-4">
      <div>
        <div className="flex justify-between items-start gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-primary/10 border border-primary/20 rounded-2xl flex items-center justify-center text-primary font-bold text-sm shrink-0">
              {course.code ? course.code.split('-')[0] : 'CRS'}
            </div>
            <div>
              <div className="flex items-center flex-wrap gap-1.5">
                <h4 className="font-extrabold text-base text-foreground">{course.name}</h4>
                {course.semester && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
                    {course.semester}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground font-mono">
                {course.code} {course.department ? `• ${course.department}` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={onEdit}
              className="p-2 text-primary hover:bg-primary/10 rounded-xl transition-colors"
              title="تعديل المقرر والجدول والقاعة"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              onClick={onDelete}
              className="p-2 text-destructive hover:bg-destructive/10 rounded-xl transition-colors"
              title="حذف المقرر"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-4 pt-3 border-t border-border/50 text-xs">
          <div className="flex items-center gap-2 p-2 rounded-xl bg-muted/40 border border-border/40">
            <MapPin className="w-4 h-4 text-emerald-500 shrink-0" />
            <div className="overflow-hidden">
              <span className="text-[10px] text-muted-foreground block">القاعة الدراسية</span>
              <span className="font-bold text-foreground truncate block">{course.room || 'قاعة 101'}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 p-2 rounded-xl bg-muted/40 border border-border/40">
            <Clock className="w-4 h-4 text-indigo-500 shrink-0" />
            <div className="overflow-hidden">
              <span className="text-[10px] text-muted-foreground block">الموعد الأسبوعي</span>
              <span className="font-bold text-foreground truncate block">
                {daysDisplay} ({timeDisplay})
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground">
        <span>
          المحاضر:{' '}
          <strong className="text-foreground">
            {course.teacher_name ? formatTeacherDisplayName(course.teacher_name, course.teacher_rank) : 'غير معين'}
          </strong>
        </span>
        <span>
          الساعات: <strong className="text-primary">{course.credit_hours || 3} س.م</strong>
        </span>
        <span className="flex items-center gap-1">
          <Users className="w-3.5 h-3.5" />
          {course.students_count || 0} / {course.capacity || 50}
        </span>
      </div>
    </div>
  );
}

interface CourseFormState {
  name: string;
  code: string;
  department: string;
  semester: string;
  teacherId: string;
  creditHours: number;
  capacity: number;
  roomId: string;
  scheduleDays: WeekDayKey[];
  slotId: string;
  startTime: string;
  endTime: string;
  description: string;
}

interface CourseCatalogContextProps {
  departments: DepartmentOption[];
  rooms: RoomOption[];
  semesters: SemesterOption[];
  defaultSemester: string;
}

interface CourseFormFieldsProps extends CourseCatalogContextProps {
  courseId?: string;
  state: CourseFormState;
  setState: React.Dispatch<React.SetStateAction<CourseFormState>>;
  teachers: User[];
  existingCourses: Course[];
  onSubmit: () => void;
  onCancel?: () => void;
  submitLabel: string;
  submitting: boolean;
}

function CourseFormFields({
  courseId,
  state,
  setState,
  teachers,
  existingCourses,
  departments,
  rooms,
  semesters,
  defaultSemester,
  onSubmit,
  onCancel,
  submitLabel,
  submitting,
}: CourseFormFieldsProps) {
  const departmentsList = departments.length > 0 ? departments : DEPARTMENTS_CATALOG;
  const roomsList = rooms.length > 0 ? rooms : ROOMS_CATALOG;
  const semesterNames =
    semesters.length > 0
      ? semesters.map((s) => s.name)
      : Array.from(new Set([defaultSemester || DEFAULT_SEMESTER, ...SEMESTERS_CATALOG]));
  const selectedRoom = findRoomOption(state.roomId, null, roomsList);

  const timeValidationError = useMemo(() => {
    const parsed = parseCourseTimeRange(state.startTime, state.endTime);
    if (!parsed) return 'وقت الانتهاء يجب أن يكون بعد وقت البداية.';
    return null;
  }, [state.startTime, state.endTime]);

  const capacityError = useMemo(() => {
    if (selectedRoom && state.capacity > selectedRoom.capacity) {
      return `السعة المطلوبة (${state.capacity}) تتجاوز سعة القاعة المختارة (${selectedRoom.capacity} مقعد).`;
    }
    return null;
  }, [selectedRoom, state.capacity]);

  const conflicts = useMemo(() => {
    if (state.scheduleDays.length === 0 || timeValidationError) return [];
    return detectCourseScheduleConflicts(
      {
        id: courseId,
        code: state.code || 'NEW',
        name: state.name || 'المقرر الجديد',
        teacher_id: state.teacherId && state.teacherId !== 'none' ? state.teacherId : null,
        semester: state.semester,
        room_id: state.roomId,
        room: selectedRoom?.name || '',
        schedule_days: state.scheduleDays,
        start_time: state.startTime,
        end_time: state.endTime,
      },
      existingCourses,
      roomsList
    );
  }, [courseId, state, selectedRoom, existingCourses, roomsList, timeValidationError]);

  const toggleDay = (dayKey: WeekDayKey) => {
    setState((prev) => {
      const exists = prev.scheduleDays.includes(dayKey);
      const next = exists
        ? prev.scheduleDays.filter((d) => d !== dayKey)
        : WEEK_DAYS_CATALOG.map((w) => w.key).filter((k) => k === dayKey || prev.scheduleDays.includes(k));
      return { ...prev, scheduleDays: next };
    });
  };

  const handleSlotChange = (val: string) => {
    if (val === 'custom') {
      setState((prev) => ({ ...prev, slotId: 'custom' }));
      return;
    }
    const found = TIME_SLOTS_CATALOG.find((t) => t.id === val);
    if (found) {
      setState((prev) => ({ ...prev, slotId: found.id, startTime: found.start, endTime: found.end }));
    }
  };

  const hasBlockingError =
    !state.name.trim() ||
    !state.code.trim() ||
    state.scheduleDays.length === 0 ||
    Boolean(timeValidationError) ||
    Boolean(capacityError) ||
    conflicts.length > 0;

  return (
    <div className="space-y-4 pt-2 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="font-semibold block mb-1">اسم المقرر *</label>
          <Input
            placeholder="مثال: هندسة البرمجيات"
            value={state.name}
            onChange={(e) => setState((p) => ({ ...p, name: e.target.value }))}
          />
        </div>
        <div>
          <label className="font-semibold block mb-1">رمز المقرر *</label>
          <Input
            dir="ltr"
            className="font-mono uppercase"
            placeholder="CS-301"
            value={state.code}
            onChange={(e) => setState((p) => ({ ...p, code: e.target.value }))}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="font-semibold block mb-1">القسم العلمي</label>
          <Select value={state.department} onValueChange={(v) => setState((p) => ({ ...p, department: v }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {state.department && !departmentsList.some((d) => d.name === state.department) && (
                <SelectItem value={state.department}>{state.department}</SelectItem>
              )}
              {departmentsList.map((d) => (
                <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="font-semibold block mb-1">الفصل الدراسي</label>
          <Select value={state.semester} onValueChange={(v) => setState((p) => ({ ...p, semester: v }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {state.semester && !semesterNames.includes(state.semester) && (
                <SelectItem value={state.semester}>{state.semester}</SelectItem>
              )}
              {semesterNames.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="sm:col-span-1">
          <label className="font-semibold block mb-1">المحاضر</label>
          <Select value={state.teacherId || 'none'} onValueChange={(v) => setState((p) => ({ ...p, teacherId: v }))}>
            <SelectTrigger><SelectValue placeholder="اختر معلماً..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">غير معين مؤقتاً</SelectItem>
              {teachers.map((t) => (
                <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="font-semibold block mb-1">الساعات المعتمدة</label>
          <Input
            type="number"
            min={1}
            max={6}
            value={state.creditHours}
            onChange={(e) => setState((p) => ({ ...p, creditHours: Number(e.target.value) }))}
          />
        </div>
        <div>
          <label className="font-semibold block mb-1">سعة الشعبة</label>
          <Input
            type="number"
            min={5}
            max={500}
            value={state.capacity}
            onChange={(e) => setState((p) => ({ ...p, capacity: Number(e.target.value) }))}
          />
        </div>
      </div>

      {/* Structured Timetable Builder */}
      <div className="p-4 rounded-2xl bg-muted/35 border border-border/70 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-extrabold text-foreground flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-primary" />
            تحديد القاعة والجدول الأسبوعي (اختيار مهيكَل)
          </h4>
          {conflicts.length === 0 && !capacityError && !timeValidationError && state.scheduleDays.length > 0 && (
            <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              لا يوجد تعارض
            </span>
          )}
        </div>

        {/* Room Picker */}
        <div>
          <label className="font-semibold text-foreground block mb-1">القاعة / المعمل *</label>
          <Select
            value={state.roomId}
            onValueChange={(v) => {
              const nextRoom = findRoomOption(v, null, roomsList);
              setState((p) => ({
                ...p,
                roomId: v,
                capacity: nextRoom && p.capacity > nextRoom.capacity ? nextRoom.capacity : p.capacity,
              }));
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="اختر القاعة..." />
            </SelectTrigger>
            <SelectContent>
              {roomsList.map((r) => {
                const roomBusy =
                  state.scheduleDays.length > 0 &&
                  !timeValidationError &&
                  detectCourseScheduleConflicts(
                    {
                      id: courseId,
                      code: state.code || 'NEW',
                      name: state.name || 'NEW',
                      semester: state.semester,
                      room_id: r.id,
                      room: r.name,
                      schedule_days: state.scheduleDays,
                      start_time: state.startTime,
                      end_time: state.endTime,
                    },
                    existingCourses,
                    roomsList
                  ).some((c) => c.type === 'room');

                return (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name} • ({r.capacity} مقعد){roomBusy ? ' ⚠️ محجوزة في هذا التوقيت' : ''}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        {/* Day Selection Pills */}
        <div className="space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-1.5">
            <label className="font-semibold text-foreground">أيام المحاضرة * (اختر يوماً أو أكثر)</label>
            <div className="flex flex-wrap gap-1">
              {DAY_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setState((p) => ({ ...p, scheduleDays: preset.days }))}
                  className="text-[10px] px-2 py-0.5 rounded-full bg-card border border-border hover:border-primary/50 text-muted-foreground hover:text-primary transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {WEEK_DAYS_CATALOG.map((d) => {
              const selected = state.scheduleDays.includes(d.key);
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => toggleDay(d.key)}
                  className={`py-2 px-2 rounded-xl font-bold border text-center transition-all ${
                    selected
                      ? 'gradient-primary text-primary-foreground border-transparent shadow-sm'
                      : 'bg-card border-border/70 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
          {state.scheduleDays.length === 0 && (
            <p className="text-[11px] text-destructive font-semibold">يرجى اختيار يوم واحد على الأقل.</p>
          )}
        </div>

        {/* Time Slot Selector */}
        <div className="space-y-2">
          <label className="font-semibold text-foreground block">الفترة الزمنية *</label>
          <Select value={state.slotId} onValueChange={handleSlotChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIME_SLOTS_CATALOG.map((slot) => (
                <SelectItem key={slot.id} value={slot.id}>
                  {slot.label}
                </SelectItem>
              ))}
              <SelectItem value="custom">توقيت مخصص (تحديد الساعات يدوياً)</SelectItem>
            </SelectContent>
          </Select>

          {state.slotId === 'custom' && (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">من الساعة</label>
                <Input
                  type="time"
                  dir="ltr"
                  value={state.startTime}
                  onChange={(e) => setState((p) => ({ ...p, startTime: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground block mb-1">إلى الساعة</label>
                <Input
                  type="time"
                  dir="ltr"
                  value={state.endTime}
                  onChange={(e) => setState((p) => ({ ...p, endTime: e.target.value }))}
                />
              </div>
            </div>
          )}
        </div>

        {/* Live Conflict / Capacity Alert */}
        {(conflicts.length > 0 || capacityError || timeValidationError) && (
          <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive space-y-1">
            <div className="flex items-center gap-1.5 font-extrabold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>لا يمكن الحفظ لوجود تعارض أو مخالفة للسعة:</span>
            </div>
            {timeValidationError && <p className="text-[11px]">• {timeValidationError}</p>}
            {capacityError && <p className="text-[11px]">• {capacityError}</p>}
            {conflicts.map((cf, idx) => (
              <p key={idx} className="text-[11px]">• {cf.message}</p>
            ))}
          </div>
        )}
      </div>

      <div>
        <label className="font-semibold block mb-1">وصف المقرر (اختياري)</label>
        <Input
          placeholder="وصف موجز لمحتوى المقرر الدراسي..."
          value={state.description}
          onChange={(e) => setState((p) => ({ ...p, description: e.target.value }))}
        />
      </div>

      <div className="flex gap-2 pt-1">
        {onCancel && (
          <Button type="button" variant="outline" className="flex-1" onClick={onCancel}>
            إلغاء
          </Button>
        )}
        <Button
          type="button"
          onClick={onSubmit}
          disabled={submitting || hasBlockingError}
          className="flex-1 gradient-primary text-primary-foreground font-bold"
        >
          {submitting ? 'جاري الحفظ...' : submitLabel}
        </Button>
      </div>
    </div>
  );
}

function buildInitialCourseState(
  course: Course | undefined,
  catalog?: Partial<CourseCatalogContextProps>
): CourseFormState {
  const departmentsList = catalog?.departments?.length ? catalog.departments : DEPARTMENTS_CATALOG;
  const roomsList = catalog?.rooms?.length ? catalog.rooms : ROOMS_CATALOG;
  const defaultSem = catalog?.defaultSemester || DEFAULT_SEMESTER;

  if (!course) {
    const firstSlot = TIME_SLOTS_CATALOG[0];
    return {
      name: '',
      code: '',
      department: departmentsList[0].name,
      semester: defaultSem,
      teacherId: 'none',
      creditHours: 3,
      capacity: roomsList[0].capacity || 40,
      roomId: roomsList[0].id,
      scheduleDays: ['sun', 'tue'],
      slotId: firstSlot.id,
      startTime: firstSlot.start,
      endTime: firstSlot.end,
      description: '',
    };
  }

  const days = parseScheduleDays(course.schedule_days, course.schedule_day);
  const tr = parseCourseTimeRange(course.start_time, course.end_time, course.schedule_time);
  const start = tr?.start || '08:30';
  const end = tr?.end || '10:00';
  const matchedSlot = TIME_SLOTS_CATALOG.find((s) => s.start === start && s.end === end);
  const roomOpt = findRoomOption(course.room_id, course.room, roomsList);

  return {
    name: course.name || '',
    code: course.code || '',
    department: course.department || departmentsList[0].name,
    semester: course.semester || defaultSem,
    teacherId: course.teacher_id || (course as any).teacherId || 'none',
    creditHours: course.credit_hours || (course as any).creditHours || 3,
    capacity: course.capacity || roomOpt?.capacity || 40,
    roomId: roomOpt?.id || roomsList[0].id,
    scheduleDays: days.length > 0 ? days : ['sun', 'tue'],
    slotId: matchedSlot ? matchedSlot.id : 'custom',
    startTime: start,
    endTime: end,
    description: course.description || '',
  };
}

interface EditCourseDialogProps extends CourseCatalogContextProps {
  course: Course;
  existingCourses: Course[];
  teachers: User[];
  onClose: () => void;
  onUpdated: (course: Course) => void;
}

function EditCourseDialog({
  course,
  existingCourses,
  teachers,
  departments,
  rooms,
  semesters,
  defaultSemester,
  onClose,
  onUpdated,
}: EditCourseDialogProps) {
  const roomsList = rooms.length > 0 ? rooms : ROOMS_CATALOG;
  const [state, setState] = useState<CourseFormState>(() =>
    buildInitialCourseState(course, { departments, rooms: roomsList, defaultSemester })
  );
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async () => {
    const roomOpt = findRoomOption(state.roomId, null, roomsList);
    try {
      setSubmitting(true);
      const payload = {
        code: state.code.trim().toUpperCase(),
        name: state.name.trim(),
        department: state.department,
        semester: state.semester,
        teacher_id: state.teacherId && state.teacherId !== 'none' ? state.teacherId : null,
        credit_hours: Number(state.creditHours) || 3,
        capacity: Number(state.capacity) || 40,
        room_id: state.roomId,
        room: roomOpt?.name || course.room,
        schedule_days: state.scheduleDays,
        start_time: state.startTime,
        end_time: state.endTime,
        schedule_day: formatScheduleDaysLabel(state.scheduleDays),
        schedule_time: formatScheduleTimeLabel(state.startTime, state.endTime),
        description: state.description.trim() || undefined,
      };
      const res = await api.put(`/admin/courses/${course.id}`, payload);
      const saved = res?.data ? { ...course, ...res.data } : { ...course, ...payload };
      toast({ title: 'تم التعديل', description: `تم تحديث جدول وبيانات مقرر ${state.name}` });
      onUpdated(saved);
    } catch (error: any) {
      toast({
        title: 'تعذر تحديث المقرر',
        description: error.message || 'فشل في تحديث المقرر',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="font-extrabold text-lg">تعديل المقرر وتحديد القاعة والجدول</DialogTitle>
        </DialogHeader>
        <CourseFormFields
          courseId={course.id}
          state={state}
          setState={setState}
          teachers={teachers}
          existingCourses={existingCourses}
          departments={departments}
          rooms={rooms}
          semesters={semesters}
          defaultSemester={defaultSemester}
          onSubmit={handleSubmit}
          onCancel={onClose}
          submitLabel="حفظ التعديلات"
          submitting={submitting}
        />
      </DialogContent>
    </Dialog>
  );
}

interface AddCourseDialogProps extends CourseCatalogContextProps {
  existingCourses: Course[];
  teachers: User[];
  onAdd: (course: Course) => void;
}

function AddCourseDialog({
  existingCourses,
  teachers,
  departments,
  rooms,
  semesters,
  defaultSemester,
  onAdd,
}: AddCourseDialogProps) {
  const roomsList = rooms.length > 0 ? rooms : ROOMS_CATALOG;
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<CourseFormState>(() =>
    buildInitialCourseState(undefined, { departments, rooms: roomsList, defaultSemester })
  );
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) {
      setState(buildInitialCourseState(undefined, { departments, rooms: roomsList, defaultSemester }));
    }
  };

  const handleSubmit = async () => {
    const roomOpt = findRoomOption(state.roomId, null, roomsList);
    try {
      setSubmitting(true);
      const courseData = {
        name: state.name.trim(),
        code: state.code.trim().toUpperCase(),
        department: state.department,
        semester: state.semester,
        teacher_id: state.teacherId && state.teacherId !== 'none' ? state.teacherId : undefined,
        credit_hours: Number(state.creditHours) || 3,
        capacity: Number(state.capacity) || 40,
        room_id: state.roomId,
        room: roomOpt?.name || 'قاعة 101',
        schedule_days: state.scheduleDays,
        start_time: state.startTime,
        end_time: state.endTime,
        schedule_day: formatScheduleDaysLabel(state.scheduleDays),
        schedule_time: formatScheduleTimeLabel(state.startTime, state.endTime),
        description: state.description.trim() || undefined,
      };

      const response = await api.post('/admin/courses', courseData);
      onAdd(response.data);
      toast({
        title: 'تمت الإضافة بنجاح',
        description: `تم إضافة المقرر ${courseData.name} في ${courseData.room}`,
      });
      setOpen(false);
    } catch (error: any) {
      toast({
        title: 'تعذر إضافة المقرر',
        description: error.message || 'فشل في إضافة المقرر',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button className="gradient-primary text-primary-foreground font-bold shadow-md shadow-primary/20">
          <Plus className="w-4 h-4 ml-1.5" />
          إضافة مقرر وجدول
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-base font-extrabold">إضافة مقرر دراسي وجدولة القاعة</DialogTitle>
        </DialogHeader>
        <CourseFormFields
          state={state}
          setState={setState}
          teachers={teachers}
          existingCourses={existingCourses}
          departments={departments}
          rooms={rooms}
          semesters={semesters}
          defaultSemester={defaultSemester}
          onSubmit={handleSubmit}
          submitLabel="تأكيد حفظ المقرر والجدول"
          submitting={submitting}
        />
      </DialogContent>
    </Dialog>
  );
}
