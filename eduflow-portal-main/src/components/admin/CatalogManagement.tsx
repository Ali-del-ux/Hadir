import { useMemo, useState } from 'react';
import {
  Building2,
  DoorOpen,
  CalendarDays,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  Power,
  PowerOff,
  Star,
  Search,
} from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { api } from '@/lib/api';
import { emitCatalogUpdated, useAcademicCatalog } from '@/hooks/useAcademicCatalog';
import { DepartmentOption, RoomOption, SemesterOption } from '@/config/academicCatalog';

interface CatalogManagementProps {
  onBack?: () => void;
}

type CatalogTab = 'departments' | 'rooms' | 'semesters';

const ROOM_TYPE_LABELS: Record<RoomOption['type'], string> = {
  hall: 'مدرج / قاعة كبرى',
  classroom: 'قاعة دراسية',
  lab: 'معمل / مختبر',
};

export function CatalogManagement({ onBack }: CatalogManagementProps) {
  const { toast } = useToast();
  const {
    departments,
    rooms,
    semesters,
    defaultSemester,
    loading,
    refresh,
  } = useAcademicCatalog(true);

  const [activeTab, setActiveTab] = useState<CatalogTab>('departments');
  const [searchQuery, setSearchQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Department Modal State
  const [deptDialogOpen, setDeptDialogOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<DepartmentOption | null>(null);
  const [deptForm, setDeptForm] = useState({
    code: '',
    numericCode: '',
    name: '',
    college: 'كلية تقنية المعلومات',
    defaultTuition: '3500',
    isActive: true,
  });

  // Room Modal State
  const [roomDialogOpen, setRoomDialogOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<RoomOption | null>(null);
  const [roomForm, setRoomForm] = useState<{
    id: string;
    name: string;
    building: string;
    capacity: string;
    type: RoomOption['type'];
    isActive: boolean;
  }>({
    id: '',
    name: '',
    building: 'المبنى الرئيسي',
    capacity: '40',
    type: 'classroom',
    isActive: true,
  });

  // Semester Modal State
  const [semDialogOpen, setSemDialogOpen] = useState(false);
  const [editingSem, setEditingSem] = useState<SemesterOption | null>(null);
  const [semForm, setSemForm] = useState({
    name: '',
    isDefault: false,
    isActive: true,
  });

  const q = searchQuery.trim().toLowerCase();

  const filteredDepts = useMemo(
    () =>
      departments.filter(
        (d) =>
          !q ||
          d.name.toLowerCase().includes(q) ||
          d.code.toLowerCase().includes(q) ||
          d.college.toLowerCase().includes(q)
      ),
    [departments, q]
  );

  const filteredRooms = useMemo(
    () =>
      rooms.filter(
        (r) =>
          !q ||
          r.name.toLowerCase().includes(q) ||
          r.id.toLowerCase().includes(q) ||
          r.building.toLowerCase().includes(q)
      ),
    [rooms, q]
  );

  const filteredSemesters = useMemo(
    () => semesters.filter((s) => !q || s.name.toLowerCase().includes(q)),
    [semesters, q]
  );

  const notifyAndSync = async (title: string, description: string) => {
    toast({ title, description });
    await refresh();
    emitCatalogUpdated();
  };

  // ==================== Department Actions ====================
  const openDeptModal = (dept?: DepartmentOption) => {
    if (dept) {
      setEditingDept(dept);
      setDeptForm({
        code: dept.code,
        numericCode: dept.numericCode || '',
        name: dept.name,
        college: dept.college || 'كلية تقنية المعلومات',
        defaultTuition: String(dept.defaultTuition ?? 3500),
        isActive: dept.isActive !== false,
      });
    } else {
      setEditingDept(null);
      setDeptForm({
        code: '',
        numericCode: '',
        name: '',
        college: 'كلية تقنية المعلومات',
        defaultTuition: '3500',
        isActive: true,
      });
    }
    setDeptDialogOpen(true);
  };

  const handleSaveDepartment = async () => {
    const cleanCode = deptForm.code.trim().toUpperCase();
    const cleanName = deptForm.name.trim();
    if (!cleanCode || !/^[A-Za-z0-9_-]{2,15}$/.test(cleanCode)) {
      toast({
        title: 'رمز غير صالح',
        description: 'رمز القسم يجب أن يكون باللغة الإنجليزية (2-15 خانة مثل SE أو AI).',
        variant: 'destructive',
      });
      return;
    }
    if (cleanName.length < 2) {
      toast({ title: 'الاسم مطلوب', description: 'يرجى إدخال اسم القسم الأكاديمي.', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        code: cleanCode,
        name: cleanName,
        college: deptForm.college.trim() || 'كلية تقنية المعلومات',
        defaultTuition: Number(deptForm.defaultTuition || 0),
        isActive: deptForm.isActive,
      };
      if (deptForm.numericCode.trim()) {
        payload.numericCode = deptForm.numericCode.trim();
      }

      if (editingDept) {
        await api.put(`/admin/departments/${encodeURIComponent(editingDept.id)}`, payload);
        await notifyAndSync('تم التحديث', `تم تحديث بيانات قسم «${cleanName}» بنجاح`);
      } else {
        await api.post('/admin/departments', payload);
        await notifyAndSync('تمت الإضافة', `تمت إضافة قسم «${cleanName}» (${cleanCode}) بنجاح`);
      }
      setDeptDialogOpen(false);
    } catch (err: any) {
      toast({
        title: 'تعذر حفظ القسم',
        description: err?.message || 'حدث خطأ أثناء حفظ بيانات القسم.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleDepartment = async (dept: DepartmentOption) => {
    try {
      await api.put(`/admin/departments/${encodeURIComponent(dept.id)}`, {
        isActive: dept.isActive === false,
      });
      await notifyAndSync(
        dept.isActive === false ? 'تم التفعيل' : 'تم التعطيل',
        `تم تغيير حالة قسم «${dept.name}».`
      );
    } catch (err: any) {
      toast({ title: 'خطأ', description: err?.message || 'تعذر تغيير الحالة', variant: 'destructive' });
    }
  };

  const handleDeleteDepartment = async (dept: DepartmentOption) => {
    try {
      await api.delete(`/admin/departments/${encodeURIComponent(dept.id)}`);
      await notifyAndSync('تم الحذف', `تم حذف قسم «${dept.name}» بنجاح`);
    } catch (err: any) {
      toast({ title: 'تعذر الحذف', description: err?.message || 'القسم مرتبط بسجلات حالية', variant: 'destructive' });
    }
  };

  // ==================== Room Actions ====================
  const openRoomModal = (room?: RoomOption) => {
    if (room) {
      setEditingRoom(room);
      setRoomForm({
        id: room.id,
        name: room.name,
        building: room.building || 'المبنى الرئيسي',
        capacity: String(room.capacity ?? 40),
        type: room.type || 'classroom',
        isActive: room.isActive !== false,
      });
    } else {
      setEditingRoom(null);
      setRoomForm({
        id: '',
        name: '',
        building: 'المبنى الرئيسي',
        capacity: '40',
        type: 'classroom',
        isActive: true,
      });
    }
    setRoomDialogOpen(true);
  };

  const handleSaveRoom = async () => {
    const cleanName = roomForm.name.trim();
    const cap = Number(roomForm.capacity);
    if (cleanName.length < 2 || !Number.isFinite(cap) || cap < 1) {
      toast({
        title: 'بيانات غير مكتملة',
        description: 'يرجى إدخال اسم القاعة وسعتها الاستيعابية (1 على الأقل).',
        variant: 'destructive',
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        name: cleanName,
        building: roomForm.building.trim() || 'المبنى الرئيسي',
        capacity: Math.round(cap),
        type: roomForm.type,
        isActive: roomForm.isActive,
      };
      if (!editingRoom && roomForm.id.trim()) {
        payload.id = roomForm.id.trim().toUpperCase();
      }

      if (editingRoom) {
        await api.put(`/admin/rooms/${encodeURIComponent(editingRoom.id)}`, payload);
        await notifyAndSync('تم التحديث', `تم تحديث القاعة «${cleanName}» بنجاح`);
      } else {
        await api.post('/admin/rooms', payload);
        await notifyAndSync('تمت الإضافة', `تمت إضافة القاعة «${cleanName}» بسعة ${cap} مقعد`);
      }
      setRoomDialogOpen(false);
    } catch (err: any) {
      toast({
        title: 'تعذر حفظ القاعة',
        description: err?.message || 'حدث خطأ أثناء حفظ بيانات القاعة.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleRoom = async (room: RoomOption) => {
    try {
      await api.put(`/admin/rooms/${encodeURIComponent(room.id)}`, {
        isActive: room.isActive === false,
      });
      await notifyAndSync(
        room.isActive === false ? 'تم التفعيل' : 'تم التعطيل',
        `تم تحديث حالة القاعة «${room.name}».`
      );
    } catch (err: any) {
      toast({ title: 'خطأ', description: err?.message || 'تعذر تغيير الحالة', variant: 'destructive' });
    }
  };

  const handleDeleteRoom = async (room: RoomOption) => {
    try {
      await api.delete(`/admin/rooms/${encodeURIComponent(room.id)}`);
      await notifyAndSync('تم الحذف', `تم حذف القاعة «${room.name}» بنجاح`);
    } catch (err: any) {
      toast({ title: 'تعذر الحذف', description: err?.message || 'القاعة مستخدمة في مقررات حالية', variant: 'destructive' });
    }
  };

  // ==================== Semester Actions ====================
  const openSemesterModal = (sem?: SemesterOption) => {
    if (sem) {
      setEditingSem(sem);
      setSemForm({
        name: sem.name,
        isDefault: Boolean(sem.isDefault),
        isActive: sem.isActive !== false,
      });
    } else {
      setEditingSem(null);
      setSemForm({
        name: '',
        isDefault: false,
        isActive: true,
      });
    }
    setSemDialogOpen(true);
  };

  const handleSaveSemester = async () => {
    const cleanName = semForm.name.trim();
    if (cleanName.length < 2) {
      toast({ title: 'الاسم مطلوب', description: 'يرجى كتابة اسم الفصل الدراسي (مثل: ربيع 2027).', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: cleanName,
        isDefault: semForm.isDefault,
        isActive: semForm.isActive,
      };
      if (editingSem) {
        await api.put(`/admin/semesters/${encodeURIComponent(editingSem.id)}`, payload);
        await notifyAndSync('تم التحديث', `تم تحديث الفصل الدراسي «${cleanName}» بنجاح`);
      } else {
        await api.post('/admin/semesters', payload);
        await notifyAndSync('تمت الإضافة', `تمت إضافة الفصل الدراسي «${cleanName}» بنجاح`);
      }
      setSemDialogOpen(false);
    } catch (err: any) {
      toast({
        title: 'تعذر حفظ الفصل',
        description: err?.message || 'حدث خطأ أثناء حفظ الفصل الدراسي.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetDefaultSemester = async (sem: SemesterOption) => {
    try {
      await api.put(`/admin/semesters/${encodeURIComponent(sem.id)}`, {
        isDefault: true,
        isActive: true,
      });
      await notifyAndSync('تم التعيين', `أصبح الفصل «${sem.name}» هو الفصل الافتراضي للتسجيل.`);
    } catch (err: any) {
      toast({ title: 'خطأ', description: err?.message || 'تعذر تعيين الفصل الافتراضي', variant: 'destructive' });
    }
  };

  const handleDeleteSemester = async (sem: SemesterOption) => {
    try {
      await api.delete(`/admin/semesters/${encodeURIComponent(sem.id)}`);
      await notifyAndSync('تم الحذف', `تم حذف الفصل «${sem.name}» بنجاح`);
    } catch (err: any) {
      toast({ title: 'تعذر الحذف', description: err?.message || 'تعذر حذف الفصل الدراسي', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="إدارة الأقسام والقاعات والفصول الدراسية"
        description="تخصيص الهيكلة الأكاديمية والرسوم الافتراضية لكل قسم وسعات القاعات والفصل الدراسي الفعّال بدون تعديل الكود"
        onBack={onBack}
      />

      {/* Quick KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card rounded-2xl border border-border p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">الأقسام الأكاديمية</p>
            <p className="text-2xl font-bold mt-1">{departments.length}</p>
            <p className="text-xs text-emerald-600 mt-0.5">
              {departments.filter((d) => d.isActive !== false).length} قسم فعّال
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">القاعات والمعامل</p>
            <p className="text-2xl font-bold mt-1">{rooms.length}</p>
            <p className="text-xs text-blue-600 mt-0.5">
              {rooms.filter((r) => r.isActive !== false).length} قاعة متاحة
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
            <DoorOpen className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">الفصل الافتراضي الحالي</p>
            <p className="text-lg font-bold mt-1 text-amber-600">{defaultSemester}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{semesters.length} فصول مسجلة</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
            <CalendarDays className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Navigation Tabs + Toolbar */}
      <div className="bg-card rounded-2xl border border-border p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <Button
            variant={activeTab === 'departments' ? 'default' : 'outline'}
            onClick={() => setActiveTab('departments')}
            className="gap-2 rounded-xl"
          >
            <Building2 className="w-4 h-4" />
            الأقسام والرسوم ({departments.length})
          </Button>
          <Button
            variant={activeTab === 'rooms' ? 'default' : 'outline'}
            onClick={() => setActiveTab('rooms')}
            className="gap-2 rounded-xl"
          >
            <DoorOpen className="w-4 h-4" />
            القاعات والمعامل ({rooms.length})
          </Button>
          <Button
            variant={activeTab === 'semesters' ? 'default' : 'outline'}
            onClick={() => setActiveTab('semesters')}
            className="gap-2 rounded-xl"
          >
            <CalendarDays className="w-4 h-4" />
            الفصول الدراسية ({semesters.length})
          </Button>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث في الدليل الأكاديمي..."
              className="pr-9 rounded-xl"
            />
          </div>
          {activeTab === 'departments' && (
            <Button onClick={() => openDeptModal()} className="gap-2 rounded-xl shrink-0">
              <Plus className="w-4 h-4" />
              إضافة قسم
            </Button>
          )}
          {activeTab === 'rooms' && (
            <Button onClick={() => openRoomModal()} className="gap-2 rounded-xl shrink-0">
              <Plus className="w-4 h-4" />
              إضافة قاعة
            </Button>
          )}
          {activeTab === 'semesters' && (
            <Button onClick={() => openSemesterModal()} className="gap-2 rounded-xl shrink-0">
              <Plus className="w-4 h-4" />
              إضافة فصل
            </Button>
          )}
        </div>
      </div>

      {/* Content Area */}
      {loading ? (
        <div className="bg-card rounded-2xl border border-border p-12 text-center text-muted-foreground">
          جاري تحميل بيانات الدليل الأكاديمي...
        </div>
      ) : activeTab === 'departments' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDepts.map((dept) => {
            const active = dept.isActive !== false;
            return (
              <div
                key={dept.id}
                className={`bg-card rounded-2xl border p-5 transition-all ${
                  active ? 'border-border' : 'border-dashed border-muted-foreground/40 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold bg-primary/10 text-primary">
                        {dept.code}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg text-xs font-mono bg-muted text-muted-foreground">
                        #{dept.numericCode}
                      </span>
                      {!active && (
                        <span className="px-2 py-0.5 rounded-lg text-xs bg-amber-500/15 text-amber-700 font-medium">
                          معطل
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-base mt-2.5">{dept.name}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{dept.college}</p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-muted-foreground">الرسوم الافتراضية: </span>
                    <span className="font-bold text-emerald-600">{dept.defaultTuition} د.ل</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-lg"
                      title={active ? 'تعطيل القسم' : 'تفعيل القسم'}
                      onClick={() => handleToggleDepartment(dept)}
                    >
                      {active ? <PowerOff className="w-4 h-4 text-amber-600" /> : <Power className="w-4 h-4 text-emerald-600" />}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-lg"
                      title="تعديل"
                      onClick={() => openDeptModal(dept)}
                    >
                      <Edit2 className="w-4 h-4 text-primary" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-lg text-destructive hover:text-destructive"
                      title="حذف"
                      onClick={() => handleDeleteDepartment(dept)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : activeTab === 'rooms' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRooms.map((room) => {
            const active = room.isActive !== false;
            return (
              <div
                key={room.id}
                className={`bg-card rounded-2xl border p-5 transition-all ${
                  active ? 'border-border' : 'border-dashed border-muted-foreground/40 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold bg-blue-500/10 text-blue-600">
                        {room.id}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg text-xs bg-muted text-muted-foreground">
                        {ROOM_TYPE_LABELS[room.type] || room.type}
                      </span>
                      {!active && (
                        <span className="px-2 py-0.5 rounded-lg text-xs bg-amber-500/15 text-amber-700 font-medium">
                          معطلة
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-base mt-2.5">{room.name}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{room.building}</p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-muted-foreground">السعة الاستيعابية: </span>
                    <span className="font-bold text-primary">{room.capacity} مقعد</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-lg"
                      title={active ? 'تعطيل القاعة' : 'تفعيل القاعة'}
                      onClick={() => handleToggleRoom(room)}
                    >
                      {active ? <PowerOff className="w-4 h-4 text-amber-600" /> : <Power className="w-4 h-4 text-emerald-600" />}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-lg"
                      title="تعديل"
                      onClick={() => openRoomModal(room)}
                    >
                      <Edit2 className="w-4 h-4 text-primary" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-lg text-destructive hover:text-destructive"
                      title="حذف"
                      onClick={() => handleDeleteRoom(room)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSemesters.map((sem) => {
            const active = sem.isActive !== false;
            return (
              <div
                key={sem.id}
                className={`bg-card rounded-2xl border p-5 transition-all ${
                  sem.isDefault ? 'border-amber-500/60 bg-amber-500/[0.03]' : 'border-border'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-base flex items-center gap-2">
                    {sem.name}
                    {sem.isDefault && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-amber-500/15 text-amber-700 font-semibold">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                        الافتراضي
                      </span>
                    )}
                  </h3>
                  {!active && (
                    <span className="px-2 py-0.5 rounded-lg text-xs bg-muted text-muted-foreground">مؤرشف</span>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between gap-2">
                  {!sem.isDefault ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-lg text-xs gap-1.5"
                      onClick={() => handleSetDefaultSemester(sem)}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      تعيين كافتراضي
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">مستخدم تلقائياً للطلاب والمقررات الجديدة</span>
                  )}
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-lg"
                      onClick={() => openSemesterModal(sem)}
                    >
                      <Edit2 className="w-4 h-4 text-primary" />
                    </Button>
                    {!sem.isDefault && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 rounded-lg text-destructive hover:text-destructive"
                        onClick={() => handleDeleteSemester(sem)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Department Dialog */}
      <Dialog open={deptDialogOpen} onOpenChange={setDeptDialogOpen}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>{editingDept ? `تعديل قسم: ${editingDept.name}` : 'إضافة قسم أكاديمي جديد'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>رمز القسم (بالإنجليزية)</Label>
                <Input
                  value={deptForm.code}
                  onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value.toUpperCase() })}
                  placeholder="مثال: SE أو DS"
                  className="mt-1 font-mono"
                />
                <p className="text-[11px] text-muted-foreground mt-1">يدخل في الترقيم مثل: 26-DS-001</p>
              </div>
              <div>
                <Label>الرمز الرقمي (اختياري)</Label>
                <Input
                  value={deptForm.numericCode}
                  onChange={(e) => setDeptForm({ ...deptForm, numericCode: e.target.value })}
                  placeholder="تلقائي (مثل 06)"
                  className="mt-1 font-mono"
                />
                <p className="text-[11px] text-muted-foreground mt-1">مثال: 2606001</p>
              </div>
            </div>
            <div>
              <Label>اسم القسم بالعربية</Label>
              <Input
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                placeholder="مثال: علم البيانات"
                className="mt-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>الكلية التابع لها</Label>
                <Input
                  value={deptForm.college}
                  onChange={(e) => setDeptForm({ ...deptForm, college: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>الرسوم الدراسية (د.ل)</Label>
                <Input
                  type="number"
                  min={0}
                  value={deptForm.defaultTuition}
                  onChange={(e) => setDeptForm({ ...deptForm, defaultTuition: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeptDialogOpen(false)}>
              إلغاء
            </Button>
            <Button onClick={handleSaveDepartment} disabled={submitting}>
              {submitting ? 'جاري الحفظ...' : editingDept ? 'حفظ التعديلات' : 'إضافة القسم'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Room Dialog */}
      <Dialog open={roomDialogOpen} onOpenChange={setRoomDialogOpen}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>{editingRoom ? `تعديل قاعة: ${editingRoom.name}` : 'إضافة قاعة أو معمل جديد'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              {!editingRoom && (
                <div>
                  <Label>رمز القاعة (اختياري)</Label>
                  <Input
                    value={roomForm.id}
                    onChange={(e) => setRoomForm({ ...roomForm, id: e.target.value.toUpperCase() })}
                    placeholder="مثال: LAB-09"
                    className="mt-1 font-mono"
                  />
                </div>
              )}
              <div className={editingRoom ? 'col-span-2' : ''}>
                <Label>اسم القاعة</Label>
                <Input
                  value={roomForm.name}
                  onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })}
                  placeholder="مثال: معمل الشبكات 2"
                  className="mt-1"
                />
              </div>
            </div>
            <div>
              <Label>المبنى / الموقع</Label>
              <Input
                value={roomForm.building}
                onChange={(e) => setRoomForm({ ...roomForm, building: e.target.value })}
                placeholder="مثال: مبنى تقنية المعلومات"
                className="mt-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>النوع</Label>
                <Select
                  value={roomForm.type}
                  onValueChange={(v) => setRoomForm({ ...roomForm, type: v as RoomOption['type'] })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="classroom">قاعة دراسية</SelectItem>
                    <SelectItem value="lab">معمل / مختبر</SelectItem>
                    <SelectItem value="hall">مدرج / قاعة كبرى</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>السعة القصوى (مقعد)</Label>
                <Input
                  type="number"
                  min={1}
                  max={1000}
                  value={roomForm.capacity}
                  onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setRoomDialogOpen(false)}>
              إلغاء
            </Button>
            <Button onClick={handleSaveRoom} disabled={submitting}>
              {submitting ? 'جاري الحفظ...' : editingRoom ? 'حفظ التعديلات' : 'إضافة القاعة'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Semester Dialog */}
      <Dialog open={semDialogOpen} onOpenChange={setSemDialogOpen}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>{editingSem ? `تعديل الفصل: ${editingSem.name}` : 'إضافة فصل دراسي جديد'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>اسم الفصل الدراسي</Label>
              <Input
                value={semForm.name}
                onChange={(e) => setSemForm({ ...semForm, name: e.target.value })}
                placeholder="مثال: ربيع 2027"
                className="mt-1"
              />
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={semForm.isDefault}
                onChange={(e) => setSemForm({ ...semForm, isDefault: e.target.checked })}
                className="rounded border-border"
              />
              <span>تعيين هذا الفصل كفصل افتراضي تلقائياً للمقررات والقبول الجديد</span>
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setSemDialogOpen(false)}>
              إلغاء
            </Button>
            <Button onClick={handleSaveSemester} disabled={submitting}>
              {submitting ? 'جاري الحفظ...' : editingSem ? 'حفظ التعديلات' : 'إضافة الفصل'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
