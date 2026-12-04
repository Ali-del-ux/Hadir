import { useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, Download, FileSpreadsheet, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { api } from '@/lib/api';
import { User } from '@/types';
import {
  DEFAULT_SEMESTER,
  DEPARTMENTS_CATALOG,
  DepartmentOption,
  findDepartmentOption,
  generateNextStudentId,
  generateNextTeacherCode,
  normalizeDepartmentName,
} from '@/config/academicCatalog';

interface ParsedImportRow {
  rowNum: number;
  name: string;
  email: string;
  role: 'student' | 'teacher';
  department: string;
  student_id?: string | null;
  teacher_code?: string | null;
  academic_year?: string | null;
  academic_rank?: 'professor' | 'associate_prof' | 'assistant_prof' | 'lecturer' | 'ta' | null;
  national_id?: string | null;
  phone?: string | null;
  total_tuition?: number;
  password: string;
  error?: string;
}

interface BulkUserImportDialogProps {
  existingUsers: User[];
  departments?: DepartmentOption[];
  defaultSemester?: string;
  onImported: () => void;
}

export function BulkUserImportDialog({
  existingUsers,
  departments = DEPARTMENTS_CATALOG,
  defaultSemester = DEFAULT_SEMESTER,
  onImported,
}: BulkUserImportDialogProps) {
  const departmentsCatalog = departments.length > 0 ? departments : DEPARTMENTS_CATALOG;
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ParsedImportRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [report, setReport] = useState<{ created: number; failed: Array<{ index: number; name: string; email: string; error: string }> } | null>(null);
  const { toast } = useToast();

  const downloadTemplate = () => {
    const sampleRows = [
      {
        'الاسم الكامل': 'يوسف علي المنصوري',
        'البريد الإلكتروني': 'yousef.26@student.edu',
        'الصفة (student/teacher)': 'student',
        'القسم': 'الأمن السيبراني',
        'الرقم الجامعي / كود المعلم': '26-SEC-010',
        'السنة الدراسية / الدرجة العلمية': 'السنة الأولى',
        'الرقم الوطني': '119988776655',
        'الهاتف': '0911234567',
        'الرسوم الدراسية': 3500,
        'كلمة المرور': 'Hadir!2026',
      },
      {
        'الاسم الكامل': 'د. طارق سالم الفيتوري',
        'البريد الإلكتروني': 'tareq.f@university.edu',
        'الصفة (student/teacher)': 'teacher',
        'القسم': 'علوم الحاسوب',
        'الرقم الجامعي / كود المعلم': 'TCH-010',
        'السنة الدراسية / الدرجة العلمية': 'assistant_prof',
        'الرقم الوطني': '',
        'الهاتف': '0921234567',
        'الرسوم الدراسية': '',
        'كلمة المرور': 'Hadir!2026',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'المستخدمون');
    XLSX.writeFile(wb, 'نموذج_استيراد_الطلبة_والمحاضرين.xlsx');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReport(null);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(workbook.Sheets[sheetName], { defval: '' });

      if (rawRows.length === 0) {
        toast({ title: 'ملف فارغ', description: 'لم يتم العثور على صفوف في الملف', variant: 'destructive' });
        return;
      }

      const seenEmails = new Set(existingUsers.map((u) => u.email.toLowerCase()));
      const seenStudentIds = new Set(existingUsers.map((u) => u.student_id || u.studentId).filter(Boolean) as string[]);
      const seenTeacherCodes = new Set(existingUsers.map((u) => u.teacher_code).filter(Boolean) as string[]);

      const workingStudentIds = Array.from(seenStudentIds);
      const workingTeacherCodes = Array.from(seenTeacherCodes);

      const parsed: ParsedImportRow[] = rawRows.map((raw, idx) => {
        const pick = (...keys: string[]) => {
          for (const k of keys) {
            if (raw[k] !== undefined && String(raw[k]).trim() !== '') return String(raw[k]).trim();
          }
          return '';
        };

        const name = pick('الاسم الكامل', 'الاسم', 'name');
        const email = pick('البريد الإلكتروني', 'البريد', 'email');
        const roleRaw = pick('الصفة (student/teacher)', 'الصفة', 'role').toLowerCase();
        const role: 'student' | 'teacher' =
          roleRaw === 'teacher' || roleRaw === 'معلم' || roleRaw === 'محاضر' ? 'teacher' : 'student';
        const deptRaw = pick('القسم', 'department') || departmentsCatalog[0].name;
        const department = normalizeDepartmentName(deptRaw, departmentsCatalog) || deptRaw;
        const idRaw = pick('الرقم الجامعي / كود المعلم', 'الرقم الجامعي', 'student_id', 'teacher_code');
        const levelOrRank = pick('السنة الدراسية / الدرجة العلمية', 'السنة الدراسية', 'academic_year', 'academic_rank');
        const nationalId = pick('الرقم الوطني', 'national_id') || null;
        const phone = pick('الهاتف', 'phone') || null;
        const tuitionRaw = pick('الرسوم الدراسية', 'total_tuition');
        const password = pick('كلمة المرور', 'password') || 'Hadir!2026';

        let studentId: string | null = null;
        let teacherCode: string | null = null;
        if (role === 'student') {
          studentId = idRaw || generateNextStudentId(workingStudentIds, department, 'year_dept_seq', departmentsCatalog);
          workingStudentIds.push(studentId);
        } else {
          teacherCode = idRaw || generateNextTeacherCode(workingTeacherCodes);
          workingTeacherCodes.push(teacherCode);
        }

        const deptDefaultTuition = findDepartmentOption(department, departmentsCatalog)?.defaultTuition ?? 3500;
        const totalTuition =
          role === 'student'
            ? tuitionRaw !== '' && !isNaN(Number(tuitionRaw))
              ? Math.max(0, Number(tuitionRaw))
              : deptDefaultTuition
            : undefined;

        let error: string | undefined;
        if (!name || name.length < 2) error = 'الاسم مطلوب';
        else if (!email || !email.includes('@')) error = 'بريد إلكتروني غير صالح';
        else if (password.length < 6) error = 'كلمة المرور أقل من 6 خانات';
        else if (seenEmails.has(email.toLowerCase())) error = 'البريد مسجل مسبقاً';
        else if (role === 'student' && studentId && seenStudentIds.has(studentId)) error = 'الرقم الجامعي مكرر';
        else if (role === 'teacher' && teacherCode && seenTeacherCodes.has(teacherCode)) error = 'كود المعلم مكرر';

        if (!error) {
          seenEmails.add(email.toLowerCase());
          if (studentId) seenStudentIds.add(studentId);
          if (teacherCode) seenTeacherCodes.add(teacherCode);
        }

        const validRanks = ['professor', 'associate_prof', 'assistant_prof', 'lecturer', 'ta'] as const;
        const academicRank =
          role === 'teacher' && validRanks.includes(levelOrRank as any)
            ? (levelOrRank as any)
            : role === 'teacher'
            ? 'assistant_prof'
            : null;

        return {
          rowNum: idx + 1,
          name,
          email,
          role,
          department,
          student_id: studentId,
          teacher_code: teacherCode,
          academic_year: role === 'student' ? levelOrRank || 'السنة الأولى' : null,
          academic_rank: academicRank,
          national_id: nationalId,
          phone,
          total_tuition: totalTuition,
          password,
          error,
        };
      });

      setRows(parsed);
    } catch (err: any) {
      toast({ title: 'خطأ في قراءة الملف', description: err?.message || 'تأكد من أن الملف بصيغة Excel أو CSV صالحة', variant: 'destructive' });
    }
  };

  const validRows = rows.filter((r) => !r.error);

  const handleImport = async () => {
    if (validRows.length === 0) return;
    try {
      setImporting(true);
      const payload = {
        users: validRows.map((r) => ({
          name: r.name,
          email: r.email,
          role: r.role,
          department: r.department,
          student_id: r.role === 'student' ? r.student_id : undefined,
          teacher_code: r.role === 'teacher' ? r.teacher_code : undefined,
          academic_year: r.role === 'student' ? r.academic_year : undefined,
          academic_rank: r.role === 'teacher' ? r.academic_rank : undefined,
          admission_semester: r.role === 'student' ? defaultSemester : undefined,
          national_id: r.national_id || undefined,
          phone: r.phone || undefined,
          total_tuition: r.total_tuition,
          must_change_password: true,
          password: r.password,
        })),
      };
      const res = await api.post('/admin/users/bulk', payload);
      const createdCount = res?.data?.created?.length || 0;
      const failedList = res?.data?.failed || [];
      setReport({ created: createdCount, failed: failedList });
      toast({
        title: 'اكتمل الاستيراد',
        description: `تم تسجيل ${createdCount} مستخدم بنجاح`,
      });
      onImported();
    } catch (err: any) {
      toast({ title: 'فشل الاستيراد', description: err?.message || 'تعذر تنفيذ الاستيراد الجماعي', variant: 'destructive' });
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setRows([]); setReport(null); } }}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-1.5 font-bold">
          <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
          <span className="hidden sm:inline">استيراد دفعة (Excel)</span>
          <span className="sm:hidden">استيراد</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-lg font-extrabold flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            الاستيراد الجماعي للطلبة وأعضاء هيئة التدريس
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2 text-xs">
          <div className="p-4 rounded-2xl bg-muted/40 border border-border/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <p className="font-bold text-foreground">1. حمّل القالب المعتمد واملأ بيانات الدفعة</p>
              <p className="text-muted-foreground mt-0.5">
                يدعم ملفات Excel (.xlsx) و CSV مع توليد آلي لأرقام القيد الناقصة وفحص التكرار قبل الحفظ.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={downloadTemplate} className="shrink-0 gap-1.5 font-bold">
              <Download className="w-4 h-4" />
              تحميل نموذج Excel
            </Button>
          </div>

          <label className="flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-primary/30 bg-primary/5 hover:bg-primary/10 transition-colors cursor-pointer text-center">
            <Upload className="w-7 h-7 text-primary mb-2" />
            <span className="font-bold text-sm text-foreground">اضغط لاختيار ملف Excel أو CSV</span>
            <span className="text-muted-foreground mt-0.5">يتم فحص البيانات وعرض المعاينة قبل التأكيد</span>
            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileChange} />
          </label>

          {rows.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-foreground">
                  معاينة البيانات: {validRows.length} صالح من أصل {rows.length} صف
                </span>
                {rows.length - validRows.length > 0 && (
                  <span className="text-destructive font-bold">
                    {rows.length - validRows.length} صف يحتوي على أخطاء وسيتم تخطيه
                  </span>
                )}
              </div>

              <div className="border rounded-xl overflow-x-auto max-h-64">
                <table className="w-full text-right border-collapse text-xs">
                  <thead className="bg-muted/70 sticky top-0">
                    <tr>
                      <th className="p-2 border-b">#</th>
                      <th className="p-2 border-b">الاسم</th>
                      <th className="p-2 border-b">الصفة</th>
                      <th className="p-2 border-b">القسم</th>
                      <th className="p-2 border-b">الرقم / الكود</th>
                      <th className="p-2 border-b">البريد</th>
                      <th className="p-2 border-b">الحالة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.rowNum} className={r.error ? 'bg-destructive/10' : 'hover:bg-muted/30'}>
                        <td className="p-2 border-b font-mono">{r.rowNum}</td>
                        <td className="p-2 border-b font-bold">{r.name || '—'}</td>
                        <td className="p-2 border-b">{r.role === 'teacher' ? 'معلم' : 'طالب'}</td>
                        <td className="p-2 border-b">{r.department}</td>
                        <td className="p-2 border-b font-mono">{r.student_id || r.teacher_code}</td>
                        <td className="p-2 border-b font-mono">{r.email || '—'}</td>
                        <td className="p-2 border-b">
                          {r.error ? (
                            <span className="text-destructive font-bold flex items-center gap-1">
                              <AlertCircle className="w-3.5 h-3.5" />
                              {r.error}
                            </span>
                          ) : (
                            <span className="text-emerald-600 font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              جاهز
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {report && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 font-bold">
                  تم إنشاء {report.created} حساب بنجاح{report.failed.length > 0 ? `، وتعذر إنشاء ${report.failed.length} صف.` : '.'}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setOpen(false)}>إغلاق</Button>
                <Button
                  onClick={handleImport}
                  disabled={importing || validRows.length === 0}
                  className="gradient-primary text-primary-foreground font-bold gap-1.5"
                >
                  {importing && <Loader2 className="w-4 h-4 animate-spin" />}
                  تأكيد استيراد {validRows.length} مستخدم
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
