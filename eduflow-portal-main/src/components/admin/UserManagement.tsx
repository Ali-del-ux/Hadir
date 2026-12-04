import { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Plus,
  Trash2,
  Edit2,
  Search,
  GraduationCap,
  BookOpen,
  KeyRound,
  Copy,
  Check,
  ShieldCheck,
  Sparkles,
  Lock,
  UserCheck,
  Building2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusPill } from '@/components/shared/StatusPill';
import { User } from '@/types';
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
  ACADEMIC_RANKS_CATALOG,
  ACADEMIC_STATUSES_CATALOG,
  ACADEMIC_YEARS_CATALOG,
  DEFAULT_SEMESTER,
  DEPARTMENTS_CATALOG,
  DepartmentOption,
  EMPLOYMENT_TYPES_CATALOG,
  SEMESTERS_CATALOG,
  STUDY_TRACKS_CATALOG,
  SemesterOption,
  StudentIdPattern,
  findDepartmentOption,
  generateNextStudentId,
  generateNextTeacherCode,
  getRankInfo,
} from '@/config/academicCatalog';
import { useAcademicCatalog } from '@/hooks/useAcademicCatalog';
import { BulkUserImportDialog } from './BulkUserImportDialog';

interface UserManagementProps {
  onBack: () => void;
  onOpenCatalog?: () => void;
}

function generateSecurePassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$';
  let result = 'Hadir!';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function UserManagement({ onBack, onOpenCatalog }: UserManagementProps) {
  const { activeDepartments, activeSemesters, defaultSemester } = useAcademicCatalog();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'teacher' | 'student'>('all');
  const [techSupportUser, setTechSupportUser] = useState<User | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchUsers();
  }, [filter, searchQuery]);

  const fetchUsers = async () => {
    try {
      const params = new URLSearchParams();
      if (filter !== 'all') params.append('role', filter);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());

      const response = await api.get(`/admin/users?${params}`);
      setUsers(response.data || []);
    } catch (error) {
      console.error('Failed to fetch users:', error);
      toast({
        title: 'خطأ',
        description: 'فشل في تحميل المستخدمين',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const teachersList = useMemo(() => users.filter((u) => u.role === 'teacher'), [users]);

  const handleDelete = async (userId: string) => {
    const userToDelete = users.find((u) => u.id === userId);
    const name = userToDelete?.name || 'المستخدم';
    const ok = window.confirm(`هل أنت متأكد من حذف ${name}؟ هذا الإجراء لا يمكن التراجع عنه.`);
    if (!ok) return;

    try {
      await api.delete(`/admin/users/${userId}`);
      setUsers(users.filter((u) => u.id !== userId));
      toast({
        title: 'تم الحذف',
        description: `${name} تم حذفه بنجاح`,
      });
    } catch (error) {
      toast({
        title: 'خطأ',
        description: 'فشل في حذف المستخدم',
        variant: 'destructive',
      });
    }
  };

  const handleUpdate = async (updated: Partial<User> & { id: string; is_active?: boolean | number }) => {
    try {
      const payload: Record<string, any> = {
        name: updated.name,
        email: updated.email,
        role: updated.role,
        department: updated.department || undefined,
        academic_status: updated.academic_status || 'active',
        national_id: updated.national_id || null,
        phone: updated.phone || null,
        must_change_password: updated.must_change_password,
      };
      if (updated.role === 'student') {
        payload.student_id = updated.student_id || updated.studentId;
        payload.academic_year = updated.academic_year || null;
        payload.admission_semester = updated.admission_semester || null;
        payload.study_track = updated.study_track || 'regular';
        payload.advisor_id = updated.advisor_id || null;
      } else if (updated.role === 'teacher') {
        payload.teacher_code = updated.teacher_code || null;
        payload.academic_rank = updated.academic_rank || null;
        payload.employment_type = updated.employment_type || null;
      }
      if (updated.is_active !== undefined) {
        payload.is_active = Boolean(updated.is_active);
      }

      const res = await api.put(`/admin/users/${updated.id}`, payload);
      const savedUser = res?.data || updated;
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...savedUser } : u)));
      setEditingUser(null);
      toast({ title: 'تم التعديل', description: `تم تحديث بيانات ${updated.name} بنجاح` });
    } catch (error: any) {
      toast({
        title: 'خطأ',
        description: error.message || 'فشل في تحديث المستخدم',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6 animate-slideUp">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <PageHeader
          title="إدارة الطلبة وهيئة التدريس"
          subtitle={`${users.length} مستخدم • ترقيم أكاديمي موحّد وتدقيق القيد`}
          onBack={onBack}
        />
        <div className="flex items-center gap-2 flex-wrap">
          {onOpenCatalog && (
            <Button variant="outline" size="sm" onClick={onOpenCatalog} className="gap-1.5 rounded-xl">
              <Building2 className="w-4 h-4 text-primary" />
              الأقسام والفصول
            </Button>
          )}
          <BulkUserImportDialog
            existingUsers={users}
            departments={activeDepartments}
            defaultSemester={defaultSemester}
            onImported={fetchUsers}
          />
          <AddUserDialog
            existingUsers={users}
            teachers={teachersList}
            departments={activeDepartments}
            semesters={activeSemesters}
            defaultSemester={defaultSemester}
            onAdd={(user) => setUsers((prev) => [user, ...prev])}
          />
        </div>
      </div>

      {/* Search & Filter */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="البحث بالاسم، البريد، الرقم الجامعي، كود المعلم، الرقم الوطني، أو القسم..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pr-10"
          />
        </div>
        <div className="flex gap-2">
          {(['all', 'teacher', 'student'] as const).map((f) => (
            <Button
              key={f}
              variant={filter === f ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter(f)}
              className={filter === f ? 'gradient-primary text-primary-foreground' : ''}
            >
              {f === 'all' ? 'الكل' : f === 'teacher' ? 'هيئة التدريس' : 'الطلاب'}
            </Button>
          ))}
        </div>
      </div>

      {/* Users List */}
      <div className="space-y-3">
        {loading ? (
          <div className="text-center py-8">جاري التحميل...</div>
        ) : users.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">لا يوجد مستخدمون مطابقون للبحث</div>
        ) : (
          users.map((user) => (
            <UserCard
              key={user.id}
              user={user}
              onDelete={() => handleDelete(user.id)}
              onEdit={() => setEditingUser(user)}
              onTechSupport={() => setTechSupportUser(user)}
            />
          ))
        )}
        {editingUser && (
          <EditUserDialog
            user={editingUser}
            teachers={teachersList}
            departments={activeDepartments}
            onClose={() => setEditingUser(null)}
            onUpdate={handleUpdate}
          />
        )}
        {techSupportUser && (
          <TechSupportResetDialog user={techSupportUser} onClose={() => setTechSupportUser(null)} />
        )}
      </div>
    </div>
  );
}

interface UserCardProps {
  user: User & { teacher_code?: string | null; department?: string | null; is_frozen?: number | boolean };
  onDelete: () => void;
  onEdit?: () => void;
  onTechSupport?: () => void;
}

function UserCard({ user, onDelete, onEdit, onTechSupport }: UserCardProps) {
  const isAdmin = user.role === 'admin';
  const isTeacher = user.role === 'teacher';
  const Icon = isAdmin ? ShieldCheck : isTeacher ? BookOpen : GraduationCap;
  const roleLabel = isAdmin ? 'مدير النظام' : isTeacher ? 'عضو هيئة تدريس' : 'طالب';
  const variant = isAdmin ? 'warning' : isTeacher ? 'primary' : 'success';
  const rankInfo = isTeacher ? getRankInfo(user.academic_rank) : undefined;
  const statusInfo = ACADEMIC_STATUSES_CATALOG.find((s) => s.id === user.academic_status);

  return (
    <div className="bg-card p-4 rounded-xl shadow-card border border-border/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 hover:shadow-card-hover transition-all">
      <div className="flex items-center gap-3">
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
            isAdmin ? 'bg-amber-500/10 text-amber-600' : isTeacher ? 'bg-primary/10 text-primary' : 'bg-success/10 text-success'
          }`}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center flex-wrap gap-1.5">
            <h4 className="font-bold text-foreground">{user.name}</h4>
            {rankInfo && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                {rankInfo.label}
              </span>
            )}
            {user.role === 'student' && user.academic_year && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
                {user.academic_year}
              </span>
            )}
            {user.academic_status && user.academic_status !== 'active' && statusInfo && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 border border-amber-500/25">
                {statusInfo.label}
              </span>
            )}
            {user.is_frozen ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-destructive/15 text-destructive border border-destructive/20">
                حساب مجمد
              </span>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            <span className="font-mono">{user.email}</span>
            {(user.student_id || user.studentId) && ` • قيد: ${user.student_id || user.studentId}`}
            {user.teacher_code && ` • كود: ${user.teacher_code}`}
            {user.department && ` • ${user.department}`}
            {user.advisor_name && ` • المرشد: ${user.advisor_name}`}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-center">
        <StatusPill label={roleLabel} variant={variant as 'success' | 'warning' | 'destructive' | 'default'} />
        <button
          onClick={onTechSupport}
          title="الدعم الفني: استعادة كلمة السر"
          className="p-1.5 text-amber-500 hover:bg-amber-500/10 rounded-lg transition-colors"
        >
          <KeyRound className="w-4 h-4" />
        </button>
        <button onClick={onEdit} title="تعديل البيانات" className="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors">
          <Edit2 className="w-4 h-4" />
        </button>
        {!isAdmin && (
          <button
            onClick={onDelete}
            title="حذف المستخدم"
            className="p-1.5 text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

interface EditUserDialogProps {
  user: User & { is_active?: boolean | number };
  teachers: User[];
  departments: DepartmentOption[];
  onClose: () => void;
  onUpdate: (user: Partial<User> & { id: string; is_active?: boolean | number }) => void;
}

function EditUserDialog({ user, teachers, departments, onClose, onUpdate }: EditUserDialogProps) {
  const departmentsList = departments.length > 0 ? departments : DEPARTMENTS_CATALOG;
  const [name, setName] = useState(user.name || '');
  const [email, setEmail] = useState(user.email || '');
  const [department, setDepartment] = useState(user.department || departmentsList[0].name);
  const [studentId, setStudentId] = useState(user.student_id || user.studentId || '');
  const [teacherCode, setTeacherCode] = useState(user.teacher_code || '');
  const [academicYear, setAcademicYear] = useState(user.academic_year || ACADEMIC_YEARS_CATALOG[0]);
  const [academicStatus, setAcademicStatus] = useState<NonNullable<User['academic_status']>>(user.academic_status || 'active');
  const [academicRank, setAcademicRank] = useState<NonNullable<User['academic_rank']>>(user.academic_rank || 'assistant_prof');
  const [employmentType, setEmploymentType] = useState<NonNullable<User['employment_type']>>(user.employment_type || 'full_time');
  const [studyTrack, setStudyTrack] = useState<NonNullable<User['study_track']>>(user.study_track || 'regular');
  const [advisorId, setAdvisorId] = useState(user.advisor_id || '');
  const [nationalId, setNationalId] = useState(user.national_id || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [newPassword, setNewPassword] = useState('');
  const { toast } = useToast();

  const handleSubmit = async () => {
    if (!name.trim() || !email.trim()) {
      toast({ title: 'خطأ', description: 'الاسم والبريد الإلكتروني مطلوبان', variant: 'destructive' });
      return;
    }
    if (user.role === 'student' && !studentId.trim()) {
      toast({ title: 'خطأ', description: 'الرقم الجامعي مطلوب للطالب', variant: 'destructive' });
      return;
    }

    if (newPassword.trim()) {
      if (newPassword.trim().length < 6) {
        toast({ title: 'خطأ', description: 'كلمة المرور يجب أن لا تقل عن 6 أحرف', variant: 'destructive' });
        return;
      }
      const ok = window.confirm('هل أنت متأكد من تغيير كلمة المرور لهذا المستخدم؟');
      if (!ok) return;
      try {
        await api.post(`/admin/users/${user.id}/password`, { password: newPassword.trim(), newPassword: newPassword.trim() });
        toast({ title: 'نجاح', description: 'تم تغيير كلمة المرور بنجاح' });
      } catch (err: any) {
        toast({ title: 'خطأ', description: err.message || 'فشل تغيير كلمة المرور', variant: 'destructive' });
        return;
      }
    }

    onUpdate({
      id: user.id,
      name: name.trim(),
      email: email.trim(),
      role: user.role,
      department,
      student_id: user.role === 'student' ? studentId.trim() : null,
      teacher_code: user.role === 'teacher' ? teacherCode.trim() || null : null,
      academic_year: user.role === 'student' ? academicYear : null,
      academic_status: academicStatus,
      academic_rank: user.role === 'teacher' ? academicRank : null,
      employment_type: user.role === 'teacher' ? employmentType : null,
      study_track: user.role === 'student' ? studyTrack : null,
      advisor_id: user.role === 'student' ? (advisorId === 'none' ? null : advisorId || null) : null,
      national_id: nationalId.trim() || null,
      phone: phone.trim() || null,
      is_active: user.is_active !== undefined ? Boolean(user.is_active) : true,
    });
  };

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="font-extrabold text-lg">تعديل السجل الأكاديمي</DialogTitle>
        </DialogHeader>

        <div className="space-y-3.5 text-xs pt-2">
          <div className="p-2.5 rounded-xl bg-muted/40 border border-border/60 flex items-center justify-between">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              صفة المستخدم:
            </span>
            <span className="font-bold text-primary">
              {user.role === 'teacher' ? 'عضو هيئة تدريس (مقفلة لحماية سلامة السجلات)' : user.role === 'student' ? 'طالب جامعي (مقفلة لحماية السجلات)' : 'مدير النظام'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold block mb-1">الاسم الكامل *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="font-semibold block mb-1">البريد الإلكتروني *</label>
              <Input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold block mb-1">القسم العلمي</label>
              <Select value={department} onValueChange={setDepartment}>
                <SelectTrigger>
                  <SelectValue placeholder="اختر القسم..." />
                </SelectTrigger>
                <SelectContent>
                  {department && !departmentsList.some((d) => d.name === department) && (
                    <SelectItem value={department}>{department}</SelectItem>
                  )}
                  {departmentsList.map((dept) => (
                    <SelectItem key={dept.id} value={dept.name}>
                      {dept.name} ({dept.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="font-semibold block mb-1">حالة القيد / الحالة الوظيفية</label>
              <Select value={academicStatus} onValueChange={(v) => setAcademicStatus(v as any)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACADEMIC_STATUSES_CATALOG.map((st) => (
                    <SelectItem key={st.id} value={st.id}>{st.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {user.role === 'student' && (
            <div className="p-3.5 rounded-xl bg-muted/30 border border-border/50 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">الرقم الجامعي *</label>
                  <Input dir="ltr" className="font-mono" value={studentId} onChange={(e) => setStudentId(e.target.value)} />
                </div>
                <div>
                  <label className="font-semibold block mb-1">السنة الدراسية</label>
                  <Select value={academicYear} onValueChange={setAcademicYear}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ACADEMIC_YEARS_CATALOG.map((y) => (
                        <SelectItem key={y} value={y}>{y}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">مسار القبول</label>
                  <Select value={studyTrack} onValueChange={(v) => setStudyTrack(v as any)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STUDY_TRACKS_CATALOG.map((t) => (
                        <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">المرشد الأكاديمي</label>
                  <Select value={advisorId || 'none'} onValueChange={setAdvisorId}>
                    <SelectTrigger><SelectValue placeholder="بدون مرشد" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">بدون مرشد معين</SelectItem>
                      {teachers.map((t) => (
                        <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}

          {user.role === 'teacher' && (
            <div className="p-3.5 rounded-xl bg-muted/30 border border-border/50 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="font-semibold block mb-1">كود المحاضر</label>
                  <Input dir="ltr" className="font-mono" value={teacherCode} onChange={(e) => setTeacherCode(e.target.value)} />
                </div>
                <div>
                  <label className="font-semibold block mb-1">الدرجة العلمية</label>
                  <Select value={academicRank} onValueChange={(v) => setAcademicRank(v as any)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ACADEMIC_RANKS_CATALOG.map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">نوع التفرغ</label>
                  <Select value={employmentType} onValueChange={(v) => setEmploymentType(v as any)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {EMPLOYMENT_TYPES_CATALOG.map((e) => (
                        <SelectItem key={e.id} value={e.id}>{e.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold block mb-1">الرقم الوطني / الهوية</label>
              <Input dir="ltr" value={nationalId} onChange={(e) => setNationalId(e.target.value)} placeholder="اختياري" />
            </div>
            <div>
              <label className="font-semibold block mb-1">رقم الهاتف</label>
              <Input dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xxxxxxxx" />
            </div>
          </div>

          <div className="pt-3 border-t">
            <label className="font-bold text-destructive block mb-1">إعادة تعيين كلمة المرور (اختياري)</label>
            <Input
              type="password"
              dir="ltr"
              placeholder="اتركه فارغاً لعدم التغيير"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>

          <div className="flex gap-2 pt-2">
            <Button variant="outline" className="flex-1" onClick={onClose}>إلغاء</Button>
            <Button className="flex-1 gradient-primary text-primary-foreground font-bold" onClick={handleSubmit}>
              حفظ التعديلات
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface AddUserDialogProps {
  existingUsers: User[];
  teachers: User[];
  departments: DepartmentOption[];
  semesters: SemesterOption[];
  defaultSemester: string;
  onAdd: (user: User) => void;
}

function AddUserDialog({ existingUsers, teachers, departments, semesters, defaultSemester, onAdd }: AddUserDialogProps) {
  const departmentsList = departments.length > 0 ? departments : DEPARTMENTS_CATALOG;
  const semesterNames =
    semesters.length > 0
      ? semesters.map((s) => s.name)
      : Array.from(new Set([defaultSemester || DEFAULT_SEMESTER, ...SEMESTERS_CATALOG]));
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<'teacher' | 'student'>('student');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState(departmentsList[0].name);
  const [idPattern, setIdPattern] = useState<StudentIdPattern>('year_dept_seq');
  const [studentId, setStudentId] = useState(() =>
    generateNextStudentId(
      existingUsers.map((u) => u.student_id || u.studentId),
      departmentsList[0].name,
      'year_dept_seq',
      departmentsList
    )
  );
  const [teacherCode, setTeacherCode] = useState(() =>
    generateNextTeacherCode(existingUsers.filter((u) => u.role === 'teacher').map((u) => u.teacher_code))
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(() => generateSecurePassword());
  const [academicYear, setAcademicYear] = useState(ACADEMIC_YEARS_CATALOG[0]);
  const [admissionSemester, setAdmissionSemester] = useState(defaultSemester || DEFAULT_SEMESTER);
  const [studyTrack, setStudyTrack] = useState<'regular' | 'parallel' | 'scholarship_50' | 'scholarship_100'>('regular');
  const [academicStatus, setAcademicStatus] = useState<'active' | 'suspended' | 'graduated' | 'withdrawn'>('active');
  const [academicRank, setAcademicRank] = useState<'professor' | 'associate_prof' | 'assistant_prof' | 'lecturer' | 'ta'>('assistant_prof');
  const [employmentType, setEmploymentType] = useState<'full_time' | 'part_time'>('full_time');
  const [advisorId, setAdvisorId] = useState('none');
  const [nationalId, setNationalId] = useState('');
  const [phone, setPhone] = useState('');
  const [totalTuition, setTotalTuition] = useState<number>(departmentsList[0].defaultTuition);
  const [tuitionManuallyEdited, setTuitionManuallyEdited] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [createdSlip, setCreatedSlip] = useState<{ user: User; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const existingStudentIds = useMemo(
    () => existingUsers.map((u) => u.student_id || u.studentId).filter(Boolean) as string[],
    [existingUsers]
  );
  const existingTeacherCodes = useMemo(
    () => existingUsers.filter((u) => u.role === 'teacher').map((u) => u.teacher_code).filter(Boolean) as string[],
    [existingUsers]
  );

  const computeRecommendedTuition = (deptName: string, trackId: string) => {
    const base = findDepartmentOption(deptName, departmentsList)?.defaultTuition ?? 3500;
    const discountPct = STUDY_TRACKS_CATALOG.find((t) => t.id === trackId)?.discountPercent ?? 0;
    return Math.round(base * (1 - discountPct / 100));
  };

  const resetForm = (targetRole: 'student' | 'teacher' = 'student') => {
    const defaultDept = departmentsList[0].name;
    const nextSid = generateNextStudentId(existingStudentIds, defaultDept, idPattern, departmentsList);
    const nextTch = generateNextTeacherCode(existingTeacherCodes);
    setRole(targetRole);
    setName('');
    setDepartment(defaultDept);
    setStudentId(nextSid);
    setTeacherCode(nextTch);
    setEmail(targetRole === 'student' ? `${nextSid.toLowerCase()}@student.edu` : `${nextTch.toLowerCase()}@university.edu`);
    setPassword(generateSecurePassword());
    setAcademicYear(ACADEMIC_YEARS_CATALOG[0]);
    setAdmissionSemester(defaultSemester || semesterNames[0] || DEFAULT_SEMESTER);
    setStudyTrack('regular');
    setAcademicStatus('active');
    setAcademicRank('assistant_prof');
    setEmploymentType('full_time');
    setAdvisorId('none');
    setNationalId('');
    setPhone('');
    setTotalTuition(computeRecommendedTuition(defaultDept, 'regular'));
    setTuitionManuallyEdited(false);
    setMustChangePassword(true);
    setCreatedSlip(null);
  };

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) {
      resetForm('student');
    }
  };

  const handleRoleChange = (nextRole: 'student' | 'teacher') => {
    setRole(nextRole);
    if (nextRole === 'student') {
      const nextSid = generateNextStudentId(existingStudentIds, department, idPattern, departmentsList);
      setStudentId(nextSid);
      setEmail(`${nextSid.toLowerCase()}@student.edu`);
    } else {
      const nextTch = generateNextTeacherCode(existingTeacherCodes);
      setTeacherCode(nextTch);
      setEmail(`${nextTch.toLowerCase()}@university.edu`);
    }
  };

  const handleDepartmentChange = (nextDept: string) => {
    setDepartment(nextDept);
    if (role === 'student') {
      const nextSid = generateNextStudentId(existingStudentIds, nextDept, idPattern, departmentsList);
      setStudentId(nextSid);
      if (!email || email.endsWith('@student.edu')) {
        setEmail(`${nextSid.toLowerCase()}@student.edu`);
      }
      if (!tuitionManuallyEdited) {
        setTotalTuition(computeRecommendedTuition(nextDept, studyTrack));
      }
    }
  };

  const handleTrackChange = (nextTrack: 'regular' | 'parallel' | 'scholarship_50' | 'scholarship_100') => {
    setStudyTrack(nextTrack);
    if (!tuitionManuallyEdited) {
      setTotalTuition(computeRecommendedTuition(department, nextTrack));
    }
  };

  const handleRegenerateId = (patternOverride?: StudentIdPattern) => {
    const activePattern = patternOverride || idPattern;
    if (role === 'student') {
      const nextSid = generateNextStudentId(existingStudentIds, department, activePattern, departmentsList);
      setStudentId(nextSid);
      setEmail(`${nextSid.toLowerCase()}@student.edu`);
    } else {
      const nextTch = generateNextTeacherCode(existingTeacherCodes);
      setTeacherCode(nextTch);
      setEmail(`${nextTch.toLowerCase()}@university.edu`);
    }
  };

  const handleSubmit = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      toast({
        title: 'خطأ',
        description: 'يرجى ملء الاسم والبريد الإلكتروني وكلمة المرور',
        variant: 'destructive',
      });
      return;
    }

    if (password.trim().length < 6) {
      toast({
        title: 'خطأ',
        description: 'كلمة المرور يجب أن لا تقل عن 6 أحرف',
        variant: 'destructive',
      });
      return;
    }

    if (role === 'student' && !studentId.trim()) {
      toast({
        title: 'خطأ',
        description: 'الرقم الجامعي مطلوب للطلاب',
        variant: 'destructive',
      });
      return;
    }

    if (role === 'teacher' && !teacherCode.trim()) {
      toast({
        title: 'خطأ',
        description: 'كود المحاضر مطلوب لأعضاء هيئة التدريس',
        variant: 'destructive',
      });
      return;
    }

    try {
      setSubmitting(true);
      const baseDeptTuition = findDepartmentOption(department, departmentsList)?.defaultTuition ?? 3500;
      const discountVal = role === 'student' ? Math.max(0, baseDeptTuition - Number(totalTuition || 0)) : 0;

      const userData: Record<string, any> = {
        name: name.trim(),
        email: email.trim(),
        password: password.trim(),
        role,
        department,
        academic_status: academicStatus,
        national_id: nationalId.trim() || undefined,
        phone: phone.trim() || undefined,
        must_change_password: mustChangePassword,
      };

      if (role === 'student') {
        userData.student_id = studentId.trim();
        userData.academic_year = academicYear;
        userData.admission_semester = admissionSemester;
        userData.study_track = studyTrack;
        userData.advisor_id = advisorId !== 'none' ? advisorId : undefined;
        userData.total_tuition = Math.max(0, Number(totalTuition || 0));
        userData.discount = discountVal;
      } else {
        userData.teacher_code = teacherCode.trim();
        userData.academic_rank = academicRank;
        userData.employment_type = employmentType;
      }

      const response = await api.post('/admin/users', userData);
      const createdUser: User = response.data;
      onAdd(createdUser);
      setCreatedSlip({ user: createdUser, password: password.trim() });
      toast({
        title: 'تم التسجيل الأكاديمي بنجاح',
        description: `تم قيد ${createdUser.name} بنجاح`,
      });
    } catch (error: any) {
      toast({
        title: 'خطأ في التسجيل',
        description: error.message || 'فشل في إضافة المستخدم',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const copyOnboardingSlip = () => {
    if (!createdSlip) return;
    const u = createdSlip.user;
    const idLabel = u.role === 'student' ? `الرقم الجامعي: ${u.student_id}` : `كود المحاضر: ${u.teacher_code}`;
    const text = `منصة حاضر الأكاديمية - بطاقة تفعيل الحساب:
الاسم: ${u.name}
الصفة: ${u.role === 'student' ? 'طالب جامعي' : 'عضو هيئة تدريس'}
القسم: ${u.department || '—'}
${idLabel}
البريد الإلكتروني: ${u.email}
كلمة المرور الأولية: ${createdSlip.password}
رابط الدخول: ${window.location.origin}/login`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
    toast({ title: 'تم النسخ', description: 'تم نسخ بطاقة بيانات التفعيل إلى الحافظة' });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button className="gradient-primary text-primary-foreground font-bold shadow-md shadow-primary/20">
          <Plus className="w-4 h-4 ml-1.5" />
          تسجيل مستخدم جديد
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-lg font-extrabold flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-primary" />
            {createdSlip ? 'بطاقة تسليم الحساب الجامعي' : 'التسجيل الأكاديمي لمستخدم جديد'}
          </DialogTitle>
        </DialogHeader>

        {createdSlip ? (
          <div className="space-y-4 pt-2 text-xs">
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2.5">
              <div className="flex items-center gap-2 font-extrabold text-sm text-emerald-700">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                تم اعتماد القيد وإنشاء الحساب بنجاح!
              </div>
              <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-card border border-border/60">
                <div><span className="text-muted-foreground">الاسم:</span> <strong className="block">{createdSlip.user.name}</strong></div>
                <div><span className="text-muted-foreground">القسم:</span> <strong className="block">{createdSlip.user.department}</strong></div>
                <div>
                  <span className="text-muted-foreground">{createdSlip.user.role === 'student' ? 'الرقم الجامعي:' : 'كود المحاضر:'}</span>
                  <strong className="block font-mono">{createdSlip.user.student_id || createdSlip.user.teacher_code}</strong>
                </div>
                <div><span className="text-muted-foreground">البريد الجامعي:</span> <strong className="block font-mono">{createdSlip.user.email}</strong></div>
                <div className="col-span-2 pt-1 border-t border-border/40 flex items-center justify-between">
                  <span className="text-muted-foreground">كلمة المرور الأولية:</span>
                  <code className="px-2 py-1 rounded bg-muted font-mono font-bold text-sm select-all">{createdSlip.password}</code>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1 gap-1.5" onClick={copyOnboardingSlip}>
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                {copied ? 'تم النسخ!' : 'نسخ بطاقة الدخول'}
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => resetForm(role)}>
                إضافة مستخدم آخر
              </Button>
              <Button className="flex-1 gradient-primary text-primary-foreground" onClick={() => setOpen(false)}>
                إغلاق
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 pt-2 text-xs">
            {/* Role Toggle */}
            <div className="flex gap-2 p-1 rounded-xl bg-muted/50 border border-border/60">
              <Button
                type="button"
                variant={role === 'student' ? 'default' : 'ghost'}
                className={`flex-1 h-9 font-bold ${role === 'student' ? 'gradient-primary text-primary-foreground' : ''}`}
                onClick={() => handleRoleChange('student')}
              >
                <GraduationCap className="w-4 h-4 ml-1.5" />
                طالب جامعي
              </Button>
              <Button
                type="button"
                variant={role === 'teacher' ? 'default' : 'ghost'}
                className={`flex-1 h-9 font-bold ${role === 'teacher' ? 'gradient-primary text-primary-foreground' : ''}`}
                onClick={() => handleRoleChange('teacher')}
              >
                <BookOpen className="w-4 h-4 ml-1.5" />
                عضو هيئة تدريس
              </Button>
            </div>

            {/* Identity Section */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold block mb-1">الاسم الكامل *</label>
                <Input placeholder="مثال: علي بن طاهر" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div>
                <label className="font-semibold block mb-1">القسم العلمي *</label>
                <Select value={department} onValueChange={handleDepartmentChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {departmentsList.map((d) => (
                      <SelectItem key={d.id} value={d.name}>
                        {d.name} ({d.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Institutional ID & Academic / Faculty Fields */}
            {role === 'student' ? (
              <div className="p-3.5 rounded-2xl bg-muted/30 border border-border/60 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-bold text-foreground flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-primary" />
                    الترقيم الجامعي والبيانات الأكاديمية
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Select
                      value={idPattern}
                      onValueChange={(v) => {
                        const p = v as StudentIdPattern;
                        setIdPattern(p);
                        handleRegenerateId(p);
                      }}
                    >
                      <SelectTrigger className="h-7 text-[11px] w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="year_dept_seq">نمط 26-SEC-001</SelectItem>
                        <SelectItem value="year_numeric_seq">نمط رقمي 2601001</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button type="button" variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => handleRegenerateId()}>
                      توليد آلي
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">الرقم الجامعي * (قابل للتعديل)</label>
                    <Input
                      dir="ltr"
                      className="font-mono font-bold"
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">السنة الدراسية</label>
                    <Select value={academicYear} onValueChange={setAcademicYear}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ACADEMIC_YEARS_CATALOG.map((y) => (
                          <SelectItem key={y} value={y}>{y}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="font-semibold block mb-1">فصل القبول</label>
                    <Select value={admissionSemester} onValueChange={setAdmissionSemester}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {semesterNames.map((sem) => (
                          <SelectItem key={sem} value={sem}>{sem}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">مسار القبول / المنحة</label>
                    <Select value={studyTrack} onValueChange={(v) => handleTrackChange(v as any)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {STUDY_TRACKS_CATALOG.map((tr) => (
                          <SelectItem key={tr.id} value={tr.id}>{tr.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">المرشد الأكاديمي</label>
                    <Select value={advisorId} onValueChange={setAdvisorId}>
                      <SelectTrigger><SelectValue placeholder="اختياري" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">غير محدد</SelectItem>
                        {teachers.map((t) => (
                          <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-border/50">
                  <div>
                    <label className="font-semibold block mb-1">الرسوم الدراسية المستحقة (د.ل)</label>
                    <Input
                      type="number"
                      min={0}
                      step="50"
                      value={totalTuition}
                      onChange={(e) => {
                        setTuitionManuallyEdited(true);
                        setTotalTuition(Math.max(0, Number(e.target.value)));
                      }}
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">حالة القيد</label>
                    <Select value={academicStatus} onValueChange={(v) => setAcademicStatus(v as any)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ACADEMIC_STATUSES_CATALOG.map((st) => (
                          <SelectItem key={st.id} value={st.id}>{st.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-muted/30 border border-border/60 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-primary" />
                    البيانات الوظيفية والأكاديمية للمحاضر
                  </span>
                  <Button type="button" variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => handleRegenerateId()}>
                    توليد كود آلي
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="font-semibold block mb-1">كود المحاضر * (قابل للتعديل)</label>
                    <Input
                      dir="ltr"
                      className="font-mono font-bold"
                      value={teacherCode}
                      onChange={(e) => setTeacherCode(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">الدرجة العلمية</label>
                    <Select value={academicRank} onValueChange={(v) => setAcademicRank(v as any)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ACADEMIC_RANKS_CATALOG.map((r) => (
                          <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">نوع التفرغ</label>
                    <Select value={employmentType} onValueChange={(v) => setEmploymentType(v as any)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {EMPLOYMENT_TYPES_CATALOG.map((e) => (
                          <SelectItem key={e.id} value={e.id}>{e.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {/* Contact & National ID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold block mb-1">الرقم الوطني / الهوية (لمنع التكرار)</label>
                <Input dir="ltr" placeholder="اختياري" value={nationalId} onChange={(e) => setNationalId(e.target.value)} />
              </div>
              <div>
                <label className="font-semibold block mb-1">رقم الهاتف</label>
                <Input dir="ltr" placeholder="09xxxxxxxx" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
            </div>

            {/* Institutional Account Credentials */}
            <div className="p-3.5 rounded-2xl bg-primary/5 border border-primary/20 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold">البريد الجامعي *</label>
                    <button
                      type="button"
                      className="text-[11px] text-primary hover:underline font-medium"
                      onClick={() => {
                        const base = (role === 'student' ? studentId : teacherCode).trim().toLowerCase() || `user${Date.now()}`;
                        setEmail(`${base}@${role === 'student' ? 'student.edu' : 'university.edu'}`);
                      }}
                    >
                      توليد من الرقم
                    </button>
                  </div>
                  <Input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold">كلمة المرور الأولية *</label>
                    <button
                      type="button"
                      className="text-[11px] text-primary hover:underline font-medium"
                      onClick={() => setPassword(generateSecurePassword())}
                    >
                      توليد عشوائي
                    </button>
                  </div>
                  <Input type="text" dir="ltr" className="font-mono" value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={mustChangePassword}
                  onChange={(e) => setMustChangePassword(e.target.checked)}
                  className="rounded border-border"
                />
                <span className="text-foreground font-medium">إلزام المستخدم بتغيير كلمة المرور عند أول تسجيل دخول</span>
              </label>
            </div>

            <Button
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full gradient-primary text-primary-foreground font-bold h-10"
            >
              {submitting ? 'جاري اعتماد القيد...' : 'اعتماد القيد وإصدار بطاقة الدخول'}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface TechSupportResetDialogProps {
  user: User;
  onClose: () => void;
}

function TechSupportResetDialog({ user, onClose }: TechSupportResetDialogProps) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const { toast } = useToast();

  const handleReset = async () => {
    if (!password || password.length < 6) {
      toast({
        title: 'تنبيه',
        description: 'يجب أن لا تقل كلمة المرور عن 6 خانات',
        variant: 'destructive',
      });
      return;
    }

    try {
      setLoading(true);
      const res = await api.post('/admin/financials/reset-password', {
        user_id: user.id,
        new_password: password,
      });

      if (res.success) {
        setResetSuccess(true);
        toast({
          title: 'تمت العملية بنجاح',
          description: 'تم تغيير كلمة المرور وإنهاء الجلسات السابقة للمستخدم',
        });
      }
    } catch (err: any) {
      toast({
        title: 'خطأ في العملية',
        description: err.message || 'فشل إعادة ضبط كلمة المرور',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const copyCredentials = () => {
    const text = `منصة حاضر - بيانات استعادة الحساب:
الاسم: ${user.name}
البريد الإلكتروني: ${user.email}
كلمة المرور الجديدة: ${password}
رابط الدخول: ${window.location.origin}/login`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
    toast({ title: 'تم النسخ', description: 'تم نسخ بيانات الدخول إلى الحافظة' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="bg-black/60 backdrop-blur-sm absolute inset-0" onClick={onClose} />
      <div className="bg-card border border-border/80 p-6 rounded-2xl shadow-2xl w-full max-w-md z-10 relative">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-lg text-foreground">الدعم الفني واستعادة الحساب</h3>
            <p className="text-xs text-muted-foreground">إعادة تعيين كلمة المرور للمستخدم وإنهاء جلساته</p>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-muted/40 border border-border/50 text-xs space-y-1 mb-4">
          <div className="flex justify-between">
            <span className="text-muted-foreground">المستخدم:</span>
            <span className="font-bold text-foreground">{user.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">البريد:</span>
            <span className="font-mono text-foreground">{user.email}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">الصفة:</span>
            <span className="font-semibold text-primary">{user.role === 'teacher' ? 'محاضر' : 'طالب'}</span>
          </div>
        </div>

        {!resetSuccess ? (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-foreground">كلمة المرور الجديدة</label>
                <button
                  type="button"
                  onClick={() => setPassword(generateSecurePassword())}
                  className="text-xs text-primary hover:underline font-medium"
                >
                  توليد كلمة سر عشوائية
                </button>
              </div>
              <Input
                type="text"
                dir="ltr"
                placeholder="أدخل كلمة المرور الجديدة..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="font-mono"
              />
            </div>

            <p className="text-[11px] text-muted-foreground leading-relaxed">
              * عند تأكيد العملية، سيتم تغيير كلمة المرور فوراً، وسيقوم النظام بتسجيل خروج هذا المستخدم من كافة الأجهزة المسجلة لحماية الحساب.
            </p>

            <div className="flex gap-2 pt-2">
              <Button variant="outline" className="flex-1" onClick={onClose} disabled={loading}>
                إلغاء
              </Button>
              <Button
                className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
                onClick={handleReset}
                disabled={loading || !password}
              >
                {loading ? 'جاري الحفظ...' : 'تأكيد التغيير'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 animate-in fade-in">
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 text-center space-y-2">
              <div className="flex items-center justify-center gap-1.5 font-bold text-sm">
                <ShieldCheck className="w-5 h-5 text-emerald-500" />
                تم تعيين كلمة المرور الجديدة بنجاح!
              </div>
              <div className="p-2.5 rounded-lg bg-card/80 border border-emerald-500/20 font-mono text-sm select-all font-bold text-foreground">
                {password}
              </div>
              <p className="text-[11px] text-muted-foreground">
                انسخ البيانات وأعطها للمستخدم ليتمكن من الدخول فوراً
              </p>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 flex items-center justify-center gap-1.5"
                onClick={copyCredentials}
              >
                {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'تم النسخ!' : 'نسخ البيانات'}</span>
              </Button>
              <Button className="flex-1" onClick={onClose}>
                إغلاق
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
