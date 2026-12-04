import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import {
  DEFAULT_SEMESTER,
  DEPARTMENTS_CATALOG,
  DepartmentOption,
  ROOMS_CATALOG,
  RoomOption,
  SEMESTERS_CATALOG,
  SemesterOption,
  WEEK_DAYS_CATALOG,
  WeekDayOption,
} from '@/config/academicCatalog';

export interface AcademicCatalogData {
  departments: DepartmentOption[];
  rooms: RoomOption[];
  semesters: SemesterOption[];
  weekDays: WeekDayOption[];
  defaultSemester: string;
}

const DEFAULT_SEMESTERS: SemesterOption[] = SEMESTERS_CATALOG.map((name, idx) => ({
  id: `sem_${idx + 1}`,
  name,
  isDefault: name === DEFAULT_SEMESTER,
  isActive: true,
}));

const FALLBACK_CATALOG: AcademicCatalogData = {
  departments: DEPARTMENTS_CATALOG,
  rooms: ROOMS_CATALOG,
  semesters: DEFAULT_SEMESTERS,
  weekDays: WEEK_DAYS_CATALOG,
  defaultSemester: DEFAULT_SEMESTER,
};

export const CATALOG_UPDATED_EVENT = 'hadir:catalog-updated';

export function emitCatalogUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CATALOG_UPDATED_EVENT));
  }
}

export function useAcademicCatalog(includeInactive = false) {
  const [catalog, setCatalog] = useState<AcademicCatalogData>(FALLBACK_CATALOG);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const endpoint = includeInactive ? '/admin/catalog?includeInactive=true' : '/admin/catalog';
      const res = await api.get(endpoint);
      if (res.success && res.data) {
        const departments: DepartmentOption[] = Array.isArray(res.data.departments)
          ? res.data.departments
          : DEPARTMENTS_CATALOG;
        const rooms: RoomOption[] = Array.isArray(res.data.rooms)
          ? res.data.rooms
          : ROOMS_CATALOG;
        const rawSemesters: SemesterOption[] = Array.isArray(res.data.semesters)
          ? res.data.semesters
          : DEFAULT_SEMESTERS;
        const weekDays: WeekDayOption[] = Array.isArray(res.data.weekDays)
          ? res.data.weekDays
          : WEEK_DAYS_CATALOG;
        const defaultSemester =
          typeof res.data.defaultSemester === 'string' && res.data.defaultSemester.trim()
            ? res.data.defaultSemester
            : rawSemesters.find((s) => s.isDefault)?.name || DEFAULT_SEMESTER;

        setCatalog({
          departments,
          rooms,
          semesters: rawSemesters,
          weekDays,
          defaultSemester,
        });
      }
    } catch (err: any) {
      setError(err?.message || 'تعذر تحميل الدليل الأكاديمي');
    } finally {
      setLoading(false);
    }
  }, [includeInactive]);

  useEffect(() => {
    refresh();
    const handler = () => {
      refresh();
    };
    window.addEventListener(CATALOG_UPDATED_EVENT, handler);
    return () => window.removeEventListener(CATALOG_UPDATED_EVENT, handler);
  }, [refresh]);

  const activeDepartments = useMemo(
    () => catalog.departments.filter((d) => d.isActive !== false),
    [catalog.departments]
  );

  const activeRooms = useMemo(
    () => catalog.rooms.filter((r) => r.isActive !== false),
    [catalog.rooms]
  );

  const activeSemesters = useMemo(
    () => catalog.semesters.filter((s) => s.isActive !== false),
    [catalog.semesters]
  );

  return {
    catalog,
    departments: catalog.departments,
    rooms: catalog.rooms,
    semesters: catalog.semesters,
    activeDepartments,
    activeRooms,
    activeSemesters,
    weekDays: catalog.weekDays,
    defaultSemester: catalog.defaultSemester,
    loading,
    error,
    refresh,
  };
}
