import { useState, useEffect, useMemo } from 'react';
import {
  MapPin,
  User,
  Clock,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Filter,
  TableProperties,
  LayoutGrid,
  Printer,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getStudentCourses } from '@/lib/api';
import { Course } from '@/types';
import {
  DEFAULT_SEMESTER,
  WEEK_DAYS_CATALOG,
  WeekDayKey,
  formatScheduleDaysLabel,
  formatScheduleTimeLabel,
  formatTeacherDisplayName,
  parseCourseTimeRange,
  parseScheduleDays,
} from '@/config/academicCatalog';

interface StudentScheduleProps {
  onBack: () => void;
}

const COURSE_CARD_PALETTES = [
  'bg-primary/10 border-primary/30 text-primary',
  'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
  'bg-indigo-500/10 border-indigo-500/30 text-indigo-700 dark:text-indigo-300',
  'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300',
  'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300',
];

export function StudentSchedule({ onBack }: StudentScheduleProps) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<'all' | WeekDayKey>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  useEffect(() => {
    loadCourses();
  }, []);

  const loadCourses = async () => {
    try {
      setLoading(true);
      const data = await getStudentCourses();
      setCourses(data || []);
    } catch (error) {
      console.error('Error loading schedule:', error);
    } finally {
      setLoading(false);
    }
  };

  const totalCredits = courses.reduce((sum, c) => sum + (c.credit_hours || 3), 0);
  const activeSemester = courses[0]?.semester || DEFAULT_SEMESTER;

  const filteredCourses = useMemo(() => {
    if (selectedDay === 'all') return courses;
    return courses.filter((c) => parseScheduleDays(c.schedule_days, c.schedule_day).includes(selectedDay));
  }, [courses, selectedDay]);

  const timeRows = useMemo(() => {
    const slotMap = new Map<string, { id: string; startMin: number; label: string }>();
    for (const c of courses) {
      const tr = parseCourseTimeRange(c.start_time, c.end_time, c.schedule_time);
      if (tr) {
        const id = `${tr.start}-${tr.end}`;
        if (!slotMap.has(id)) {
          slotMap.set(id, {
            id,
            startMin: tr.startMin,
            label: formatScheduleTimeLabel(tr.start, tr.end),
          });
        }
      }
    }
    return Array.from(slotMap.values()).sort((a, b) => a.startMin - b.startMin);
  }, [courses]);

  const courseColorMap = useMemo(() => {
    const map = new Map<string, string>();
    courses.forEach((c, idx) => {
      map.set(c.id, COURSE_CARD_PALETTES[idx % COURSE_CARD_PALETTES.length]);
    });
    return map;
  }, [courses]);

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-card/60 backdrop-blur-md p-6 rounded-3xl border border-border/60">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onBack} className="p-2 -mr-2">
            <ArrowRight className="w-5 h-5" />
          </Button>
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h2 className="text-2xl font-black text-foreground">الجدول الدراسي ومواقع القاعات</h2>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                {activeSemester}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              مواعيد المحاضرات الأسبوعية، القاعات الدراسية، وأعضاء هيئة التدريس
            </p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <div className="px-3.5 py-1.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs font-bold text-emerald-600">
            {totalCredits} ساعة معتمدة
          </div>
          <div className="px-3.5 py-1.5 rounded-2xl bg-primary/10 border border-primary/20 text-xs font-bold text-primary">
            {courses.length} مواد مسجلة
          </div>

          <div className="flex rounded-xl border border-border bg-card p-1">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                viewMode === 'table' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <TableProperties className="w-3.5 h-3.5" />
              الجدول الشبكي
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                viewMode === 'cards' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              البطاقات
            </button>
          </div>

          <Button variant="outline" size="sm" onClick={() => window.print()} className="rounded-xl gap-1.5 text-xs font-bold">
            <Printer className="w-3.5 h-3.5" />
            طباعة
          </Button>
        </div>
      </div>

      {/* Filter by Day (for Cards mode or highlighting in Table mode) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground ml-2 shrink-0">
          <Filter className="w-3.5 h-3.5" />
          <span>تصفية باليوم:</span>
        </div>
        <button
          onClick={() => setSelectedDay('all')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
            selectedDay === 'all'
              ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/30'
              : 'bg-card border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted'
          }`}
        >
          كافة الأيام
        </button>
        {WEEK_DAYS_CATALOG.map((day) => (
          <button
            key={day.key}
            onClick={() => setSelectedDay(day.key)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
              selectedDay === day.key
                ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/30'
                : 'bg-card border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            {day.label}
          </button>
        ))}
      </div>

      {/* Schedule Content */}
      {loading ? (
        <div className="text-center py-16 text-sm text-muted-foreground">جاري تحميل الجدول الأكاديمي...</div>
      ) : courses.length === 0 ? (
        <div className="p-16 text-center bg-card rounded-3xl border border-dashed border-border text-muted-foreground space-y-2">
          <Calendar className="w-10 h-10 mx-auto text-muted-foreground/50 mb-2" />
          <h4 className="font-bold text-foreground">لا توجد مقررات مسجلة حالياً</h4>
          <p className="text-xs text-muted-foreground">بمجرد تسجيلك في المقررات الدراسية ستظهر مواعيدها هنا</p>
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-card rounded-3xl border border-border/70 overflow-x-auto shadow-sm">
          <table className="w-full min-w-[780px] text-right border-collapse text-xs">
            <thead>
              <tr className="bg-muted/60 border-b border-border">
                <th className="p-3.5 font-extrabold text-muted-foreground w-40">الفترة الزمنية</th>
                {WEEK_DAYS_CATALOG.map((day) => {
                  const isHighlighted = selectedDay === day.key;
                  return (
                    <th
                      key={day.key}
                      className={`p-3.5 font-extrabold text-center border-r border-border/50 ${
                        isHighlighted ? 'bg-primary/10 text-primary' : 'text-foreground'
                      }`}
                    >
                      {day.label}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {timeRows.map((slot) => (
                <tr key={slot.id} className="border-b border-border/50 last:border-b-0">
                  <td className="p-3.5 font-mono font-bold text-[11px] text-muted-foreground bg-muted/20 align-middle">
                    {slot.label}
                  </td>
                  {WEEK_DAYS_CATALOG.map((day) => {
                    const dimmed = selectedDay !== 'all' && selectedDay !== day.key;
                    const cellCourses = courses.filter((c) => {
                      const days = parseScheduleDays(c.schedule_days, c.schedule_day);
                      const tr = parseCourseTimeRange(c.start_time, c.end_time, c.schedule_time);
                      return days.includes(day.key) && tr && `${tr.start}-${tr.end}` === slot.id;
                    });
                    return (
                      <td
                        key={day.key}
                        className={`p-2 border-r border-border/40 align-top min-w-[135px] transition-opacity ${
                          dimmed ? 'opacity-35' : ''
                        }`}
                      >
                        {cellCourses.length === 0 ? (
                          <div className="h-16 flex items-center justify-center text-[11px] text-muted-foreground/40">—</div>
                        ) : (
                          <div className="space-y-1.5">
                            {cellCourses.map((course) => (
                              <div
                                key={course.id}
                                className={`p-2.5 rounded-2xl border space-y-1 ${
                                  courseColorMap.get(course.id) || COURSE_CARD_PALETTES[0]
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-mono font-black text-[11px]">{course.code}</span>
                                  <span className="text-[10px] font-bold opacity-80">{course.credit_hours || 3} س.م</span>
                                </div>
                                <div className="font-extrabold text-foreground leading-snug line-clamp-2">
                                  {course.name}
                                </div>
                                <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                                  <MapPin className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{course.room || 'قاعة 101'}</span>
                                </div>
                                <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                                  <User className="w-3 h-3 shrink-0" />
                                  <span className="truncate">
                                    {formatTeacherDisplayName(course.teacher_name, course.teacher_rank)}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="p-16 text-center bg-card rounded-3xl border border-dashed border-border text-muted-foreground space-y-2">
          <Calendar className="w-10 h-10 mx-auto text-muted-foreground/50 mb-2" />
          <h4 className="font-bold text-foreground">لا توجد محاضرات في هذا اليوم</h4>
          <p className="text-xs text-muted-foreground">يمكنك اختيار "كافة الأيام" للاطلاع على الجدول الكامل</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCourses.map((course) => {
            const daysLabel = formatScheduleDaysLabel(parseScheduleDays(course.schedule_days, course.schedule_day));
            const timeLabel =
              course.start_time && course.end_time
                ? formatScheduleTimeLabel(course.start_time, course.end_time)
                : course.schedule_time || '09:00 ص - 10:30 ص';

            return (
              <div
                key={course.id}
                className="bg-card p-5 rounded-3xl border border-border/70 hover:border-primary/40 hover:shadow-lg transition-all space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-black text-sm">
                        {course.code.split('-')[0]}
                      </div>
                      <div>
                        <h3 className="font-black text-base text-foreground leading-snug">{course.name}</h3>
                        <span className="text-xs text-muted-foreground font-mono">{course.code}</span>
                      </div>
                    </div>

                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 shrink-0">
                      {course.credit_hours || 3} س.م
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-muted/40 border border-border/60 space-y-2">
                    <div className="flex items-center gap-2 text-xs">
                      <MapPin className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span className="text-muted-foreground">مكان القاعة:</span>
                      <strong className="text-foreground font-black text-sm">
                        {course.room || 'قاعة الخوارزمي (204)'}
                      </strong>
                    </div>

                    <div className="flex items-center gap-2 text-xs pt-1.5 border-t border-border/40">
                      <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
                      <span className="text-muted-foreground">الموعد الأسبوعي:</span>
                      <span className="text-foreground font-bold">{daysLabel}</span>
                      <span className="font-mono text-muted-foreground text-[11px]">({timeLabel})</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-primary" />
                    <span>
                      المحاضر:{' '}
                      <strong className="text-foreground font-semibold">
                        {formatTeacherDisplayName(course.teacher_name, course.teacher_rank)}
                      </strong>
                    </span>
                  </div>
                  <span className="flex items-center gap-1 text-emerald-500 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    مقرر مسجل
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
