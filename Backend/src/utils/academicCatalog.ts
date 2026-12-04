/**
 * Backend Academic Catalog, Schedule Normalization & Conflict Detection Engine
 * Mirrors frontend academicCatalog.ts for strict server-side validation and MySQL parity.
 */

export type WeekDayKey = 'sat' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu';

export interface DepartmentOption {
  id: string;
  code: string;
  numericCode: string;
  name: string;
  college: string;
  defaultTuition: number;
  aliases: string[];
  isActive?: boolean;
}

export interface RoomOption {
  id: string;
  name: string;
  building: string;
  capacity: number;
  type: 'hall' | 'classroom' | 'lab';
  aliases?: string[];
  isActive?: boolean;
}

export interface SemesterOption {
  id: string;
  name: string;
  isDefault?: boolean;
  isActive?: boolean;
}

export const DEFAULT_SEMESTER = 'خريف 2026';

export const SEMESTERS_CATALOG: string[] = [
  'خريف 2026',
  'ربيع 2027',
  'صيف 2027',
  'خريف 2027',
];

export const DEPARTMENTS_CATALOG: DepartmentOption[] = [
  {
    id: 'SEC',
    code: 'SEC',
    numericCode: '01',
    name: 'الأمن السيبراني',
    college: 'كلية تقنية المعلومات',
    defaultTuition: 3500,
    aliases: ['امن سيبراني', 'أمن سيبراني', 'أمن المعلومات والحاسوب', 'الأمن السيبراني'],
  },
  {
    id: 'CS',
    code: 'CS',
    numericCode: '02',
    name: 'علوم الحاسوب',
    college: 'كلية تقنية المعلومات',
    defaultTuition: 3500,
    aliases: ['علوم حاسوب', 'علوم الحاسوب', 'Computer Science'],
  },
  {
    id: 'AI',
    code: 'AI',
    numericCode: '03',
    name: 'الذكاء الاصطناعي',
    college: 'كلية تقنية المعلومات',
    defaultTuition: 3800,
    aliases: ['ذكاء اصطناعي', 'الذكاء الاصطناعي'],
  },
  {
    id: 'SE',
    code: 'SE',
    numericCode: '04',
    name: 'هندسة البرمجيات',
    college: 'كلية تقنية المعلومات',
    defaultTuition: 3600,
    aliases: ['هندسة برمجيات', 'هندسة البرمجيات', 'Software Engineering'],
  },
  {
    id: 'DS',
    code: 'DS',
    numericCode: '05',
    name: 'علم البيانات',
    college: 'كلية تقنية المعلومات',
    defaultTuition: 3600,
    aliases: ['علم بيانات', 'علم البيانات'],
  },
  {
    id: 'NET',
    code: 'NET',
    numericCode: '06',
    name: 'الشبكات والاتصالات',
    college: 'كلية تقنية المعلومات',
    defaultTuition: 3500,
    aliases: ['شبكات', 'الشبكات', 'الشبكات والاتصالات', 'شبكات وأمن معلومات'],
  },
];

export const ROOMS_CATALOG: RoomOption[] = [
  { id: 'R-101', name: 'قاعة إدوارد سنودن - مدرج 101', building: 'المبنى الرئيسي', capacity: 120, type: 'hall', aliases: ['مدرج 101', 'قاعة 101'] },
  { id: 'R-204', name: 'قاعة الخوارزمي - مبنى التقنية', building: 'مبنى التقنية', capacity: 60, type: 'classroom', aliases: ['قاعة الخوارزمي (204)', 'قاعة الخوارزمي'] },
  { id: 'R-102', name: 'قاعة 102 - المبنى الرئيسي', building: 'المبنى الرئيسي', capacity: 50, type: 'classroom', aliases: ['قاعة 102'] },
  { id: 'R-104', name: 'قاعة 104 - مبنى العلوم', building: 'مبنى العلوم', capacity: 50, type: 'classroom', aliases: ['قاعة 104'] },
  { id: 'R-205', name: 'قاعة 205 - مبنى التقنية', building: 'مبنى التقنية', capacity: 45, type: 'classroom', aliases: ['قاعة 205'] },
  { id: 'R-LAB2', name: 'مختبر المعالجات الدقيقة - معمل 2', building: 'مبنى المعامل', capacity: 35, type: 'lab' },
  { id: 'R-LAB4', name: 'مختبر الذكاء الاصطناعي - قاعة 4', building: 'مبنى المعامل', capacity: 35, type: 'lab', aliases: ['معمل الذكاء الاصطناعي (401)'] },
  { id: 'R-LAB301', name: 'معمل الأمن السيبراني (301)', building: 'مبنى المعامل', capacity: 30, type: 'lab' },
  { id: 'R-LAB302', name: 'معمل البيانات (302)', building: 'مبنى المعامل', capacity: 30, type: 'lab' },
];

export const WEEK_DAYS_CATALOG: Array<{ key: WeekDayKey; label: string; aliases: string[] }> = [
  { key: 'sat', label: 'السبت', aliases: ['السبت', 'سبت', 'sat', 'saturday'] },
  { key: 'sun', label: 'الأحد', aliases: ['الأحد', 'الاحد', 'احد', 'أحد', 'sun', 'sunday'] },
  { key: 'mon', label: 'الاثنين', aliases: ['الاثنين', 'الإثنين', 'اثنين', 'إثنين', 'mon', 'monday'] },
  { key: 'tue', label: 'الثلاثاء', aliases: ['الثلاثاء', 'ثلاثاء', 'tue', 'tuesday'] },
  { key: 'wed', label: 'الأربعاء', aliases: ['الأربعاء', 'الاربعاء', 'اربعاء', 'أربعاء', 'wed', 'wednesday'] },
  { key: 'thu', label: 'الخميس', aliases: ['الخميس', 'خميس', 'thu', 'thursday'] },
];

export function normalizeArabicText(value: string): string {
  return (value || '')
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

export function findDepartmentOption(
  input?: string | null,
  catalog: DepartmentOption[] = DEPARTMENTS_CATALOG
): DepartmentOption | undefined {
  if (!input) return undefined;
  const norm = normalizeArabicText(input);
  return catalog.find(
    (d) =>
      d.id.toLowerCase() === norm ||
      d.code.toLowerCase() === norm ||
      normalizeArabicText(d.name) === norm ||
      (d.aliases || []).some((a) => normalizeArabicText(a) === norm)
  );
}

export function normalizeDepartmentName(
  input?: string | null,
  catalog: DepartmentOption[] = DEPARTMENTS_CATALOG
): string | null {
  if (!input || !input.trim()) return null;
  const found = findDepartmentOption(input, catalog);
  return found ? found.name : input.trim();
}

export function findRoomOption(
  roomId?: string | null,
  roomName?: string | null,
  catalog: RoomOption[] = ROOMS_CATALOG
): RoomOption | undefined {
  if (roomId) {
    const byId = catalog.find((r) => r.id === roomId);
    if (byId) return byId;
  }
  if (roomName) {
    const norm = normalizeArabicText(roomName);
    return catalog.find(
      (r) =>
        normalizeArabicText(r.name) === norm ||
        (r.aliases || []).some((a) => normalizeArabicText(a) === norm)
    );
  }
  return undefined;
}

export function parseScheduleDays(scheduleDays?: string[] | string | null, scheduleDayStr?: string | null): WeekDayKey[] {
  const tokens: string[] = [];

  if (Array.isArray(scheduleDays)) {
    tokens.push(...scheduleDays.map(String));
  } else if (typeof scheduleDays === 'string' && scheduleDays.trim()) {
    try {
      const parsed = JSON.parse(scheduleDays);
      if (Array.isArray(parsed)) tokens.push(...parsed.map(String));
      else tokens.push(...scheduleDays.split(/[-–,/،\s]+/));
    } catch {
      tokens.push(...scheduleDays.split(/[-–,/،\s]+/));
    }
  }

  if (tokens.length === 0 && scheduleDayStr) {
    tokens.push(...scheduleDayStr.split(/[-–,/،\s]+/));
  }

  const matched = new Set<WeekDayKey>();
  for (const raw of tokens) {
    const norm = normalizeArabicText(raw);
    if (!norm) continue;
    for (const day of WEEK_DAYS_CATALOG) {
      if (
        day.key === norm ||
        day.aliases.some((alias) => normalizeArabicText(alias) === norm)
      ) {
        matched.add(day.key);
      }
    }
  }

  return WEEK_DAYS_CATALOG.map((d) => d.key).filter((k) => matched.has(k));
}

export function formatScheduleDaysLabel(days: WeekDayKey[]): string {
  if (!days || days.length === 0) return 'الأحد - الثلاثاء';
  return days
    .map((key) => WEEK_DAYS_CATALOG.find((d) => d.key === key)?.label || key)
    .join(' - ');
}

export function parseTimeToMinutes(raw: string): number | null {
  const cleaned = normalizeArabicText(raw);
  const match = cleaned.match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  if (isNaN(hours) || isNaN(minutes) || minutes < 0 || minutes > 59 || hours > 23) {
    return null;
  }

  const isPM =
    cleaned.includes('مساء') ||
    cleaned.includes('م') ||
    cleaned.includes('pm') ||
    (cleaned.includes('ظهر') && hours < 12);
  const isAM = cleaned.includes('صباح') || cleaned.includes('ص') || cleaned.includes('am');

  if (isPM && hours < 12) {
    hours += 12;
  } else if (isAM && hours === 12) {
    hours = 0;
  } else if (!isPM && !isAM && hours >= 1 && hours <= 6) {
    hours += 12;
  }

  return hours * 60 + minutes;
}

export function minutesToHHmm(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatHHmmArabic(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(h) || isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'م' : 'ص';
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatScheduleTimeLabel(startTime?: string | null, endTime?: string | null): string {
  if (!startTime || !endTime) return '10:00 ص - 11:30 ص';
  return `${formatHHmmArabic(startTime)} - ${formatHHmmArabic(endTime)}`;
}

export function parseCourseTimeRange(
  startTime?: string | null,
  endTime?: string | null,
  scheduleTimeStr?: string | null
): { start: string; end: string; startMin: number; endMin: number } | null {
  if (startTime && endTime) {
    const sMin = parseTimeToMinutes(startTime);
    const eMin = parseTimeToMinutes(endTime);
    if (sMin !== null && eMin !== null && eMin > sMin) {
      return {
        start: minutesToHHmm(sMin),
        end: minutesToHHmm(eMin),
        startMin: sMin,
        endMin: eMin,
      };
    }
  }

  if (scheduleTimeStr) {
    const parts = scheduleTimeStr.split(/[-–—]/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      let sMin = parseTimeToMinutes(parts[0]);
      let eMin = parseTimeToMinutes(parts[1]);
      if (sMin !== null && eMin !== null) {
        if (parts[1].includes('ظهر') && sMin >= 12 * 60 && eMin < sMin) {
          eMin += 12 * 60;
        }
        if (parts[1].includes('مساء') && sMin < 12 * 60 && sMin <= 7 * 60) {
          sMin += 12 * 60;
        }
        if (eMin <= sMin && eMin < 12 * 60) {
          eMin += 12 * 60;
        }
        if (eMin > sMin) {
          return {
            start: minutesToHHmm(sMin),
            end: minutesToHHmm(eMin),
            startMin: sMin,
            endMin: eMin,
          };
        }
      }
    }
  }

  return null;
}

export interface SchedulableCourseLike {
  id?: string;
  code: string;
  name: string;
  teacher_id?: string | null;
  semester?: string | null;
  room_id?: string | null;
  room?: string | null;
  schedule_days?: string[] | string | null;
  schedule_day?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  schedule_time?: string | null;
}

export interface ScheduleConflict {
  type: 'room' | 'teacher' | 'student';
  conflictingCourseId?: string;
  conflictingCourseCode: string;
  conflictingCourseName: string;
  overlappingDays: WeekDayKey[];
  message: string;
}

function normalizedRoomKey(c: SchedulableCourseLike, roomsCatalog: RoomOption[] = ROOMS_CATALOG): string {
  const matched = findRoomOption(c.room_id, c.room, roomsCatalog);
  if (matched) return matched.id;
  return normalizeArabicText(c.room_id || c.room || '');
}

export function doCoursesOverlap(a: SchedulableCourseLike, b: SchedulableCourseLike): {
  overlaps: boolean;
  overlappingDays: WeekDayKey[];
} {
  const semA = normalizeArabicText(a.semester || DEFAULT_SEMESTER);
  const semB = normalizeArabicText(b.semester || DEFAULT_SEMESTER);
  if (semA !== semB) {
    return { overlaps: false, overlappingDays: [] };
  }

  const daysA = parseScheduleDays(a.schedule_days, a.schedule_day);
  const daysB = parseScheduleDays(b.schedule_days, b.schedule_day);
  const overlappingDays = daysA.filter((d) => daysB.includes(d));
  if (overlappingDays.length === 0) {
    return { overlaps: false, overlappingDays: [] };
  }

  const timeA = parseCourseTimeRange(a.start_time, a.end_time, a.schedule_time);
  const timeB = parseCourseTimeRange(b.start_time, b.end_time, b.schedule_time);
  if (!timeA || !timeB) {
    return { overlaps: false, overlappingDays: [] };
  }

  const timeOverlap = timeA.startMin < timeB.endMin && timeB.startMin < timeA.endMin;
  return {
    overlaps: timeOverlap,
    overlappingDays: timeOverlap ? overlappingDays : [],
  };
}

export function detectCourseScheduleConflicts(
  candidate: SchedulableCourseLike,
  existingCourses: SchedulableCourseLike[],
  roomsCatalog: RoomOption[] = ROOMS_CATALOG
): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];
  const candidateRoom = normalizedRoomKey(candidate, roomsCatalog);

  for (const existing of existingCourses) {
    if (candidate.id && existing.id && candidate.id === existing.id) continue;

    const { overlaps, overlappingDays } = doCoursesOverlap(candidate, existing);
    if (!overlaps) continue;

    const daysText = formatScheduleDaysLabel(overlappingDays);
    const existingRoom = normalizedRoomKey(existing, roomsCatalog);

    if (candidateRoom && existingRoom && candidateRoom === existingRoom) {
      conflicts.push({
        type: 'room',
        conflictingCourseId: existing.id,
        conflictingCourseCode: existing.code,
        conflictingCourseName: existing.name,
        overlappingDays,
        message: `تعارض في القاعة: القاعة محجوزة لمقرر «${existing.name}» (${existing.code}) أيام (${daysText}) في توقيت متقاطع.`,
      });
    }

    if (candidate.teacher_id && existing.teacher_id && candidate.teacher_id === existing.teacher_id) {
      conflicts.push({
        type: 'teacher',
        conflictingCourseId: existing.id,
        conflictingCourseCode: existing.code,
        conflictingCourseName: existing.name,
        overlappingDays,
        message: `تعارض في جدول المحاضر: المحاضر مكلّف بمقرر «${existing.name}» (${existing.code}) أيام (${daysText}) في نفس التوقيت.`,
      });
    }
  }

  return conflicts;
}

export function detectStudentCourseConflict(
  targetCourse: SchedulableCourseLike,
  studentEnrolledCourses: SchedulableCourseLike[]
): ScheduleConflict | null {
  for (const enrolled of studentEnrolledCourses) {
    if (targetCourse.id && enrolled.id && targetCourse.id === enrolled.id) continue;
    const { overlaps, overlappingDays } = doCoursesOverlap(targetCourse, enrolled);
    if (overlaps) {
      const daysText = formatScheduleDaysLabel(overlappingDays);
      return {
        type: 'student',
        conflictingCourseId: enrolled.id,
        conflictingCourseCode: enrolled.code,
        conflictingCourseName: enrolled.name,
        overlappingDays,
        message: `تعارض في جدول الطالب مع مقرر «${enrolled.name}» (${enrolled.code}) أيام (${daysText}) في توقيت متقاطع.`,
      };
    }
  }
  return null;
}

export function generateNextTeacherCode(existingCodes: Array<string | null | undefined>): string {
  let maxNum = 0;
  for (const code of existingCodes) {
    if (!code) continue;
    const match = String(code).trim().match(/^(?:TCH-|T)(\d+)$/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxNum) maxNum = num;
    }
  }
  return `TCH-${String(maxNum + 1).padStart(3, '0')}`;
}
