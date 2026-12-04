import {
  detectCourseScheduleConflicts,
  detectStudentCourseConflict,
  doCoursesOverlap,
  findDepartmentOption,
  findRoomOption,
  formatScheduleDaysLabel,
  formatScheduleTimeLabel,
  generateNextTeacherCode,
  normalizeDepartmentName,
  parseCourseTimeRange,
  parseScheduleDays,
} from '../../src/utils/academicCatalog';
import { createCourseSchema } from '../../src/schemas/course.schema';
import { createUserSchema, bulkCreateUsersSchema } from '../../src/schemas/user.schema';
import {
  createDepartmentSchema,
  createRoomSchema,
  createSemesterSchema,
} from '../../src/schemas/catalog.schema';

describe('Academic Catalog, ID Generation & Timetable Conflict Engine', () => {
  test('normalizes legacy department spellings into canonical names', () => {
    expect(normalizeDepartmentName('امن سيبراني')).toBe('الأمن السيبراني');
    expect(normalizeDepartmentName('أمن المعلومات والحاسوب')).toBe('الأمن السيبراني');
    expect(normalizeDepartmentName('علوم حاسوب')).toBe('علوم الحاسوب');
    expect(normalizeDepartmentName('شبكات')).toBe('الشبكات والاتصالات');
  });

  test('parses schedule days reliably regardless of Arabic hamza variations or English abbreviations', () => {
    expect(parseScheduleDays(null, 'الإثنين - الأربعاء')).toEqual(['mon', 'wed']);
    expect(parseScheduleDays(null, 'الاثنين - الاربعاء')).toEqual(['mon', 'wed']);
    expect(parseScheduleDays(null, 'Mon - Wed')).toEqual(['mon', 'wed']);
    expect(parseScheduleDays(['sun', 'tue'], null)).toEqual(['sun', 'tue']);
    expect(formatScheduleDaysLabel(['mon', 'wed'])).toBe('الاثنين - الأربعاء');
  });

  test('parses 12h Arabic & 24h time strings accurately', () => {
    expect(parseCourseTimeRange('10:00', '11:30')).toEqual({
      start: '10:00',
      end: '11:30',
      startMin: 600,
      endMin: 690,
    });
    expect(parseCourseTimeRange(null, null, '01:30 - 03:00 مساءً')).toEqual({
      start: '13:30',
      end: '15:00',
      startMin: 810,
      endMin: 900,
    });
    expect(formatScheduleTimeLabel('13:00', '14:30')).toBe('01:00 م - 02:30 م');
  });

  test('allows back-to-back courses and detects overlapping times accurately', () => {
    const existing = [
      {
        id: 'crs-1',
        code: 'SEC-401',
        name: 'أمن الشبكات',
        teacher_id: 'usr-8',
        semester: 'خريف 2026',
        room_id: 'R-101',
        room: 'قاعة إدوارد سنودن - مدرج 101',
        schedule_days: ['sun', 'tue'],
        start_time: '10:00',
        end_time: '11:30',
      },
    ];

    // Back-to-back in same room and same teacher: NO conflict
    const backToBack = detectCourseScheduleConflicts(
      {
        code: 'SEC-402',
        name: 'تحليل البرمجيات',
        teacher_id: 'usr-8',
        semester: 'خريف 2026',
        room_id: 'R-101',
        schedule_days: ['sun', 'tue'],
        start_time: '11:30',
        end_time: '13:00',
      },
      existing
    );
    expect(backToBack).toHaveLength(0);

    // Same room & overlapping time on Tuesday: ROOM conflict
    const roomConflict = detectCourseScheduleConflicts(
      {
        code: 'CS-201',
        name: 'خوارزميات',
        teacher_id: 'usr-9',
        semester: 'خريف 2026',
        room_id: 'R-101',
        schedule_days: ['tue', 'thu'],
        start_time: '10:30',
        end_time: '12:00',
      },
      existing
    );
    expect(roomConflict.some((c) => c.type === 'room')).toBe(true);

    // Different room, same teacher & overlapping time: TEACHER conflict
    const teacherConflict = detectCourseScheduleConflicts(
      {
        code: 'SE-300',
        name: 'نظم التشغيل',
        teacher_id: 'usr-8',
        semester: 'خريف 2026',
        room_id: 'R-204',
        schedule_days: ['sun'],
        start_time: '09:30',
        end_time: '10:30',
      },
      existing
    );
    expect(teacherConflict.some((c) => c.type === 'teacher')).toBe(true);

    // Different semester: NO conflict
    const diffSemester = doCoursesOverlap(
      { ...existing[0], semester: 'ربيع 2027' },
      existing[0]
    );
    expect(diffSemester.overlaps).toBe(false);
  });

  test('detects student timetable conflict when enrolling in overlapping courses', () => {
    const enrolled = [
      {
        id: 'crs-2',
        code: 'CS-302',
        name: 'معمارية الحاسوب',
        semester: 'خريف 2026',
        schedule_days: ['mon', 'wed'],
        start_time: '11:30',
        end_time: '13:00',
      },
    ];
    const conflict = detectStudentCourseConflict(
      {
        id: 'crs-9',
        code: 'NET-202',
        name: 'الشبكات',
        semester: 'خريف 2026',
        schedule_days: ['wed'],
        start_time: '12:00',
        end_time: '13:30',
      },
      enrolled
    );
    expect(conflict).not.toBeNull();
    expect(conflict?.conflictingCourseCode).toBe('CS-302');
  });

  test('generates sequential teacher codes without random jumps', () => {
    expect(generateNextTeacherCode(['T0001', 'T0005', 'TCH-007'])).toBe('TCH-008');
    expect(generateNextTeacherCode([])).toBe('TCH-001');
  });

  test('validates structured Zod schemas for users, bulk import, and courses', () => {
    const courseParsed = createCourseSchema.safeParse({
      body: {
        code: 'CS-410',
        name: 'النظم الذكية',
        department: 'الذكاء الاصطناعي',
        semester: 'خريف 2026',
        capacity: 35,
        room_id: 'R-204',
        schedule_days: ['sun', 'tue'],
        start_time: '08:30',
        end_time: '10:00',
      },
    });
    expect(courseParsed.success).toBe(true);

    const legacyCourseParsed = createCourseSchema.safeParse({
      body: {
        code: 'M1-101',
        name: 'Security & Cryptography',
        credit_hours: 4,
        room: 'Hall 305',
        schedule_day: 'Mon - Wed',
        schedule_time: '11:00 - 12:30',
      },
    });
    expect(legacyCourseParsed.success).toBe(true);

    const userParsed = createUserSchema.safeParse({
      body: {
        name: 'يوسف علي',
        email: 'yousef@student.edu',
        role: 'student',
        student_id: '26-SEC-001',
        department: 'الأمن السيبراني',
        academic_year: 'السنة الأولى',
        academic_status: 'active',
        study_track: 'scholarship_50',
        total_tuition: 1750,
        discount: 1750,
        must_change_password: true,
        password: 'Password123!',
      },
    });
    expect(userParsed.success).toBe(true);

    const bulkParsed = bulkCreateUsersSchema.safeParse({
      body: {
        users: [
          {
            name: 'طالب دفعة',
            email: 'batch1@student.edu',
            role: 'student',
            student_id: '26-CS-001',
            password: 'Password123!',
          },
        ],
      },
    });
    expect(bulkParsed.success).toBe(true);
  });

  test('supports dynamically supplied department and room catalogs and validates catalog schemas', () => {
    const customDepts = [
      {
        id: 'DEPT-DATA',
        code: 'DS',
        numericCode: '06',
        name: 'علم البيانات',
        college: 'كلية تقنية المعلومات',
        defaultTuition: 4800,
        aliases: ['علم البيانات'],
      },
    ];
    expect(findDepartmentOption('DS', customDepts)?.defaultTuition).toBe(4800);
    expect(normalizeDepartmentName('علم البيانات', customDepts)).toBe('علم البيانات');

    const customRooms = [
      {
        id: 'R-999',
        name: 'قاعة الابتكار 999',
        building: 'المبنى الذكي',
        capacity: 75,
        type: 'hall' as const,
        aliases: [],
      },
    ];
    expect(findRoomOption('R-999', null, customRooms)?.capacity).toBe(75);

    const conflicts = detectCourseScheduleConflicts(
      {
        code: 'DS-101',
        name: 'مبادئ البيانات',
        semester: 'ربيع 2027',
        room_id: 'R-999',
        room: 'قاعة الابتكار 999',
        schedule_days: ['sun', 'tue'],
        start_time: '09:00',
        end_time: '10:30',
      },
      [
        {
          id: 'crs-ds-0',
          code: 'DS-100',
          name: 'مدخل علم البيانات',
          semester: 'ربيع 2027',
          room_id: 'R-999',
          room: 'قاعة الابتكار 999',
          schedule_days: ['tue'],
          start_time: '09:30',
          end_time: '11:00',
        },
      ],
      customRooms
    );
    expect(conflicts.some((c) => c.type === 'room')).toBe(true);

    expect(
      createDepartmentSchema.safeParse({
        body: { code: 'DS', numericCode: '06', name: 'علم البيانات', college: 'تقنية المعلومات', defaultTuition: 4800 },
      }).success
    ).toBe(true);
    expect(
      createRoomSchema.safeParse({
        body: { name: 'معمل الروبوتات', building: 'الهندسة', capacity: 32, type: 'lab' },
      }).success
    ).toBe(true);
    expect(
      createSemesterSchema.safeParse({
        body: { name: 'ربيع 2027', isDefault: true },
      }).success
    ).toBe(true);
  });
});
