import crypto from 'crypto';
import { pool } from '../config/database';
import {
  DEFAULT_SEMESTER,
  DEPARTMENTS_CATALOG,
  DepartmentOption,
  ROOMS_CATALOG,
  RoomOption,
  SEMESTERS_CATALOG,
  SemesterOption,
  WEEK_DAYS_CATALOG,
  findDepartmentOption,
  findRoomOption,
} from '../utils/academicCatalog';

export class CatalogDomainError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function mapDeptRow(r: any): DepartmentOption {
  let aliases: string[] = [];
  if (r.aliases_json) {
    try {
      const parsed = JSON.parse(r.aliases_json);
      if (Array.isArray(parsed)) aliases = parsed.map(String);
    } catch {
      aliases = [];
    }
  }
  return {
    id: r.id,
    code: r.code,
    numericCode: r.numeric_code,
    name: r.name,
    college: r.college || 'كلية تقنية المعلومات',
    defaultTuition: Number(r.default_tuition ?? 3500),
    aliases,
    isActive: r.is_active !== undefined ? Boolean(r.is_active) : true,
  };
}

function mapRoomRow(r: any): RoomOption {
  let aliases: string[] = [];
  if (r.aliases_json) {
    try {
      const parsed = JSON.parse(r.aliases_json);
      if (Array.isArray(parsed)) aliases = parsed.map(String);
    } catch {
      aliases = [];
    }
  }
  return {
    id: r.id,
    name: r.name,
    building: r.building || 'المبنى الرئيسي',
    capacity: Number(r.capacity ?? 40),
    type: r.room_type || 'classroom',
    aliases,
    isActive: r.is_active !== undefined ? Boolean(r.is_active) : true,
  };
}

function mapSemesterRow(r: any): SemesterOption {
  return {
    id: r.id,
    name: r.name,
    isDefault: Boolean(r.is_default),
    isActive: r.is_active !== undefined ? Boolean(r.is_active) : true,
  };
}

export async function getDepartmentsCatalog(includeInactive = false): Promise<DepartmentOption[]> {
  try {
    const query = includeInactive
      ? `SELECT * FROM academic_departments ORDER BY numeric_code ASC, name ASC`
      : `SELECT * FROM academic_departments WHERE is_active = 1 ORDER BY numeric_code ASC, name ASC`;
    const [rows] = await pool.execute<any[]>(query);
    return rows.length > 0 || includeInactive ? rows.map(mapDeptRow) : DEPARTMENTS_CATALOG;
  } catch {
    return DEPARTMENTS_CATALOG;
  }
}

export async function getRoomsCatalog(includeInactive = false): Promise<RoomOption[]> {
  try {
    const query = includeInactive
      ? `SELECT * FROM academic_rooms ORDER BY building ASC, name ASC`
      : `SELECT * FROM academic_rooms WHERE is_active = 1 ORDER BY building ASC, name ASC`;
    const [rows] = await pool.execute<any[]>(query);
    return rows.length > 0 || includeInactive ? rows.map(mapRoomRow) : ROOMS_CATALOG;
  } catch {
    return ROOMS_CATALOG;
  }
}

export async function getSemestersCatalog(includeInactive = false): Promise<SemesterOption[]> {
  try {
    const query = includeInactive
      ? `SELECT * FROM academic_semesters ORDER BY is_default DESC, created_at ASC`
      : `SELECT * FROM academic_semesters WHERE is_active = 1 ORDER BY is_default DESC, created_at ASC`;
    const [rows] = await pool.execute<any[]>(query);
    if (rows.length > 0 || includeInactive) {
      return rows.map(mapSemesterRow);
    }
  } catch {
    // Fallback below
  }
  return SEMESTERS_CATALOG.map((name, idx) => ({
    id: `sem_${idx + 1}`,
    name,
    isDefault: name === DEFAULT_SEMESTER,
    isActive: true,
  }));
}

export async function getFullCatalog(includeInactive = false) {
  const [departments, rooms, semesters] = await Promise.all([
    getDepartmentsCatalog(includeInactive),
    getRoomsCatalog(includeInactive),
    getSemestersCatalog(includeInactive),
  ]);
  const defaultSem = semesters.find((s) => s.isDefault)?.name || semesters[0]?.name || DEFAULT_SEMESTER;
  return {
    departments,
    rooms,
    semesters,
    weekDays: WEEK_DAYS_CATALOG,
    defaultSemester: defaultSem,
  };
}

export async function resolveDepartmentFromCatalog(input?: string | null): Promise<{
  option?: DepartmentOption;
  normalizedName: string | null;
}> {
  if (!input || !input.trim()) return { normalizedName: null };
  const catalog = await getDepartmentsCatalog(true);
  const found = findDepartmentOption(input, catalog);
  return {
    option: found,
    normalizedName: found ? found.name : input.trim(),
  };
}

export async function resolveRoomFromCatalog(roomId?: string | null, roomName?: string | null): Promise<{
  option?: RoomOption;
  catalog: RoomOption[];
}> {
  const catalog = await getRoomsCatalog(true);
  return {
    option: findRoomOption(roomId, roomName, catalog),
    catalog,
  };
}

// ==================== Department CRUD ====================
export async function createDepartment(data: {
  code: string;
  numericCode?: string;
  name: string;
  college?: string;
  defaultTuition?: number;
  isActive?: boolean;
}): Promise<DepartmentOption> {
  const code = data.code.trim().toUpperCase();
  const name = data.name.trim();
  const college = (data.college || 'كلية تقنية المعلومات').trim();
  const defaultTuition = data.defaultTuition !== undefined ? Math.max(0, Number(data.defaultTuition)) : 3500;
  const isActive = data.isActive !== undefined ? Boolean(data.isActive) : true;

  const [existing] = await pool.execute<any[]>(
    `SELECT id FROM academic_departments WHERE code = ? OR name = ?`,
    [code, name]
  );
  if (existing.length > 0) {
    throw new CatalogDomainError('اسم القسم أو رمزه مسجل مسبقاً');
  }

  let numericCode = data.numericCode?.trim();
  if (!numericCode) {
    const [allRows] = await pool.execute<any[]>(`SELECT numeric_code FROM academic_departments`);
    const maxNum = allRows.reduce((max, r) => {
      const n = parseInt(String(r.numeric_code), 10);
      return !isNaN(n) && n > max ? n : max;
    }, 0);
    numericCode = String(maxNum + 1).padStart(2, '0');
  }

  const id = code;
  await pool.execute(
    `INSERT INTO academic_departments (id, code, numeric_code, name, college, default_tuition, aliases_json, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, code, numericCode, name, college, defaultTuition, JSON.stringify([]), isActive]
  );

  const [rows] = await pool.execute<any[]>(`SELECT * FROM academic_departments WHERE id = ?`, [id]);
  return mapDeptRow(rows[0]);
}

export async function updateDepartment(
  id: string,
  data: {
    code?: string;
    numericCode?: string;
    name?: string;
    college?: string;
    defaultTuition?: number;
    isActive?: boolean;
  }
): Promise<DepartmentOption> {
  const [curRows] = await pool.execute<any[]>(`SELECT * FROM academic_departments WHERE id = ?`, [id]);
  if (curRows.length === 0) {
    throw new CatalogDomainError('القسم غير موجود', 404);
  }
  const current = curRows[0];

  const nextCode = data.code ? data.code.trim().toUpperCase() : current.code;
  const nextName = data.name ? data.name.trim() : current.name;

  const [dup] = await pool.execute<any[]>(
    `SELECT id FROM academic_departments WHERE id != ? AND (code = ? OR name = ?)`,
    [id, nextCode, nextName]
  );
  if (dup.length > 0) {
    throw new CatalogDomainError('اسم القسم أو رمزه مستخدم لقسم آخر');
  }

  await pool.execute(
    `UPDATE academic_departments
     SET code = ?,
         numeric_code = ?,
         name = ?,
         college = ?,
         default_tuition = ?,
         is_active = ?
     WHERE id = ?`,
    [
      nextCode,
      data.numericCode?.trim() || current.numeric_code,
      nextName,
      data.college?.trim() || current.college,
      data.defaultTuition !== undefined ? Math.max(0, Number(data.defaultTuition)) : current.default_tuition,
      data.isActive !== undefined ? Boolean(data.isActive) : Boolean(current.is_active),
      id,
    ]
  );

  // Sync department display name to active users and courses if renamed
  if (nextName !== current.name) {
    await pool.execute(`UPDATE users SET department = ? WHERE department = ? AND deleted_at IS NULL`, [
      nextName,
      current.name,
    ]);
    await pool.execute(`UPDATE courses SET department = ? WHERE department = ? AND deleted_at IS NULL`, [
      nextName,
      current.name,
    ]);
  }

  const [rows] = await pool.execute<any[]>(`SELECT * FROM academic_departments WHERE id = ?`, [id]);
  return mapDeptRow(rows[0]);
}

export async function deleteDepartment(id: string): Promise<{ success: boolean }> {
  const [curRows] = await pool.execute<any[]>(`SELECT * FROM academic_departments WHERE id = ?`, [id]);
  if (curRows.length === 0) {
    throw new CatalogDomainError('القسم غير موجود', 404);
  }
  const deptName = curRows[0].name;

  const [userRefs] = await pool.execute<any[]>(
    `SELECT COUNT(*) AS cnt FROM users WHERE department = ? AND deleted_at IS NULL`,
    [deptName]
  );
  const [courseRefs] = await pool.execute<any[]>(
    `SELECT COUNT(*) AS cnt FROM courses WHERE department = ? AND deleted_at IS NULL`,
    [deptName]
  );
  if ((userRefs[0]?.cnt || 0) > 0 || (courseRefs[0]?.cnt || 0) > 0) {
    throw new CatalogDomainError('لا يمكن حذف القسم لوجود مستخدمين أو مقررات مرتبطة به؛ يمكنك تعطيله بدلاً من الحذف.');
  }

  await pool.execute(`DELETE FROM academic_departments WHERE id = ?`, [id]);
  return { success: true };
}

// ==================== Room CRUD ====================
export async function createRoom(data: {
  id?: string;
  name: string;
  building?: string;
  capacity: number;
  type?: 'hall' | 'classroom' | 'lab';
  isActive?: boolean;
}): Promise<RoomOption> {
  const name = data.name.trim();
  const [existing] = await pool.execute<any[]>(`SELECT id FROM academic_rooms WHERE name = ?`, [name]);
  if (existing.length > 0) {
    throw new CatalogDomainError('اسم القاعة مسجل مسبقاً');
  }

  const id = data.id?.trim() || `R-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  await pool.execute(
    `INSERT INTO academic_rooms (id, name, building, capacity, room_type, aliases_json, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      name,
      (data.building || 'المبنى الرئيسي').trim(),
      Math.max(1, Number(data.capacity)),
      data.type || 'classroom',
      JSON.stringify([]),
      data.isActive !== undefined ? Boolean(data.isActive) : true,
    ]
  );

  const [rows] = await pool.execute<any[]>(`SELECT * FROM academic_rooms WHERE id = ?`, [id]);
  return mapRoomRow(rows[0]);
}

export async function updateRoom(
  id: string,
  data: {
    name?: string;
    building?: string;
    capacity?: number;
    type?: 'hall' | 'classroom' | 'lab';
    isActive?: boolean;
  }
): Promise<RoomOption> {
  const [curRows] = await pool.execute<any[]>(`SELECT * FROM academic_rooms WHERE id = ?`, [id]);
  if (curRows.length === 0) {
    throw new CatalogDomainError('القاعة غير موجودة', 404);
  }
  const current = curRows[0];
  const nextName = data.name ? data.name.trim() : current.name;

  const [dup] = await pool.execute<any[]>(`SELECT id FROM academic_rooms WHERE id != ? AND name = ?`, [id, nextName]);
  if (dup.length > 0) {
    throw new CatalogDomainError('اسم القاعة مستخدم لقاعة أخرى');
  }

  await pool.execute(
    `UPDATE academic_rooms
     SET name = ?,
         building = ?,
         capacity = ?,
         room_type = ?,
         is_active = ?
     WHERE id = ?`,
    [
      nextName,
      data.building?.trim() || current.building,
      data.capacity !== undefined ? Math.max(1, Number(data.capacity)) : current.capacity,
      data.type || current.room_type,
      data.isActive !== undefined ? Boolean(data.isActive) : Boolean(current.is_active),
      id,
    ]
  );

  if (nextName !== current.name) {
    await pool.execute(`UPDATE courses SET room = ? WHERE room_id = ? AND deleted_at IS NULL`, [nextName, id]);
  }

  const [rows] = await pool.execute<any[]>(`SELECT * FROM academic_rooms WHERE id = ?`, [id]);
  return mapRoomRow(rows[0]);
}

export async function deleteRoom(id: string): Promise<{ success: boolean }> {
  const [curRows] = await pool.execute<any[]>(`SELECT * FROM academic_rooms WHERE id = ?`, [id]);
  if (curRows.length === 0) {
    throw new CatalogDomainError('القاعة غير موجودة', 404);
  }
  const [courseRefs] = await pool.execute<any[]>(
    `SELECT COUNT(*) AS cnt FROM courses WHERE (room_id = ? OR room = ?) AND deleted_at IS NULL`,
    [id, curRows[0].name]
  );
  if ((courseRefs[0]?.cnt || 0) > 0) {
    throw new CatalogDomainError('لا يمكن حذف القاعة لوجود مقررات مجدولة فيها؛ يمكنك تعطيلها بدلاً من الحذف.');
  }

  await pool.execute(`DELETE FROM academic_rooms WHERE id = ?`, [id]);
  return { success: true };
}

// ==================== Semester CRUD ====================
export async function createSemester(data: {
  name: string;
  isDefault?: boolean;
  isActive?: boolean;
}): Promise<SemesterOption> {
  const name = data.name.trim();
  const [existing] = await pool.execute<any[]>(`SELECT id FROM academic_semesters WHERE name = ?`, [name]);
  if (existing.length > 0) {
    throw new CatalogDomainError('الفصل الدراسي مسجل مسبقاً');
  }

  const id = `sem_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
  if (data.isDefault) {
    await pool.execute(`UPDATE academic_semesters SET is_default = FALSE`);
  }
  await pool.execute(
    `INSERT INTO academic_semesters (id, name, is_default, is_active) VALUES (?, ?, ?, ?)`,
    [id, name, Boolean(data.isDefault), data.isActive !== undefined ? Boolean(data.isActive) : true]
  );

  const [rows] = await pool.execute<any[]>(`SELECT * FROM academic_semesters WHERE id = ?`, [id]);
  return mapSemesterRow(rows[0]);
}

export async function updateSemester(
  id: string,
  data: { name?: string; isDefault?: boolean; isActive?: boolean }
): Promise<SemesterOption> {
  const [curRows] = await pool.execute<any[]>(`SELECT * FROM academic_semesters WHERE id = ?`, [id]);
  if (curRows.length === 0) {
    throw new CatalogDomainError('الفصل الدراسي غير موجود', 404);
  }
  const current = curRows[0];
  const nextName = data.name ? data.name.trim() : current.name;

  if (data.isDefault) {
    await pool.execute(`UPDATE academic_semesters SET is_default = FALSE`);
  }
  await pool.execute(
    `UPDATE academic_semesters SET name = ?, is_default = ?, is_active = ? WHERE id = ?`,
    [
      nextName,
      data.isDefault !== undefined ? Boolean(data.isDefault) : Boolean(current.is_default),
      data.isActive !== undefined ? Boolean(data.isActive) : Boolean(current.is_active),
      id,
    ]
  );

  const [rows] = await pool.execute<any[]>(`SELECT * FROM academic_semesters WHERE id = ?`, [id]);
  return mapSemesterRow(rows[0]);
}

export async function deleteSemester(id: string): Promise<{ success: boolean }> {
  const [curRows] = await pool.execute<any[]>(`SELECT * FROM academic_semesters WHERE id = ?`, [id]);
  if (curRows.length === 0) {
    throw new CatalogDomainError('الفصل الدراسي غير موجود', 404);
  }
  const [courseRefs] = await pool.execute<any[]>(
    `SELECT COUNT(*) AS cnt FROM courses WHERE semester = ? AND deleted_at IS NULL`,
    [curRows[0].name]
  );
  if ((courseRefs[0]?.cnt || 0) > 0) {
    throw new CatalogDomainError('لا يمكن حذف الفصل لوجود مقررات مسجلة فيه؛ يمكنك تعطيله.');
  }

  await pool.execute(`DELETE FROM academic_semesters WHERE id = ?`, [id]);
  return { success: true };
}
