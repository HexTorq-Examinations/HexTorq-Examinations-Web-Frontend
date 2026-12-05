'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { TableColumnsType } from 'antd';
import { ArrowLeft, CalendarDays, GraduationCap, School, Users } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EnterpriseTable } from '@/components/common/EnterpriseTable';
import { StudentsView } from '@/components/admin-views/StudentsView';
import { api } from '@/lib/api';
import type { ExamMapping } from '@/types/admin';
import { useAcademicStore } from '@/store/academicStore';

type ClassTab = 'overview' | 'students' | 'exams';

interface ClassDetail {
  id: string;
  name: string;
  studentCount: number;
  department: {
    id: string;
    name: string;
    school: { id: string; name: string; batch: { id: string; name: string } };
  };
}

const tabHref = (classId: string, tab: ClassTab) => tab === 'overview'
  ? `/admin/students/${classId}`
  : `/admin/students/${classId}/${tab}`;

export function ClassWorkspace({ classId, activeTab }: { classId: string; activeTab: ClassTab }) {
  const { selectedBatchId, setSelectedBatchId } = useAcademicStore();
  const [classDetail, setClassDetail] = useState<ClassDetail | null>(null);
  const [mappings, setMappings] = useState<ExamMapping[]>([]);
  const [mappingsTotal, setMappingsTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/classes/${classId}`);
        if (!cancelled) {
          setClassDetail(data);
          if (selectedBatchId !== data.department.school.batch.id) setSelectedBatchId(data.department.school.batch.id);
        }
        if (activeTab === 'exams') {
          const response = await api.get('/exam-mappings', { params: { classId, page: 1, pageSize: 100, tab: 'active' } });
          if (!cancelled) {
            setMappings(response.data.data || []);
            setMappingsTotal(response.data.meta?.total || 0);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [activeTab, classId, selectedBatchId, setSelectedBatchId]);

  const returnHref = classDetail
    ? `/admin/students?schoolId=${classDetail.department.school.id}&departmentId=${classDetail.department.id}`
    : '/admin/students';
  const breadcrumbs = classDetail
    ? [
      { label: 'Admin', href: '/admin/dashboard' },
      { label: 'Students', href: '/admin/students' },
      { label: classDetail.department.school.batch.name },
      { label: classDetail.department.school.name },
      { label: classDetail.department.name, href: returnHref },
      { label: classDetail.name },
    ]
    : [{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Students', href: '/admin/students' }, { label: 'Class' }];

  const mappingColumns: TableColumnsType<ExamMapping> = [
    { title: 'Exam', dataIndex: 'examTitle', key: 'examTitle', width: 260, render: (title) => <span className="font-medium">{title}</span> },
    { title: 'Subject', dataIndex: 'examSubject', key: 'examSubject', width: 180 },
    { title: 'Date', dataIndex: 'date', key: 'date', width: 140, render: (date) => new Date(date).toLocaleDateString() },
    { title: 'Time', key: 'time', width: 170, render: (_, mapping) => `${mapping.startTime} – ${mapping.endTime}` },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 150, render: (status) => <Badge variant="secondary" className="border-0 bg-blue-100 text-blue-700">{status}</Badge> },
  ];

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={classDetail ? `${classDetail.name} Class` : 'Class'}
        description="Manage this class without losing its academic context."
        breadcrumbs={breadcrumbs}
        showSearch={false}
        actions={<Link href={returnHref} className="inline-flex h-9 items-center rounded-md border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"><ArrowLeft className="mr-2 h-4 w-4" />Back to Classes</Link>}
      />

      <nav className="flex w-fit rounded-lg bg-slate-100 p-1 dark:bg-slate-900" aria-label="Class sections">
        {(['overview', 'students', 'exams'] as const).map((tab) => (
          <Link key={tab} href={tabHref(classId, tab)} className={`rounded-md px-4 py-2 text-sm font-medium capitalize transition-colors ${activeTab === tab ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}>
            {tab}
          </Link>
        ))}
      </nav>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <Card><CardContent className="flex items-center gap-4 p-6"><Users className="h-8 w-8 text-blue-600" /><div><p className="text-sm text-slate-500">Students</p><p className="text-2xl font-bold">{classDetail?.studentCount ?? '—'}</p></div></CardContent></Card>
          <Card><CardContent className="flex items-center gap-4 p-6"><GraduationCap className="h-8 w-8 text-emerald-600" /><div><p className="text-sm text-slate-500">Department</p><p className="text-lg font-bold">{classDetail?.department.name ?? 'Loading…'}</p></div></CardContent></Card>
          <Card><CardContent className="flex items-center gap-4 p-6"><School className="h-8 w-8 text-purple-600" /><div><p className="text-sm text-slate-500">School</p><p className="text-lg font-bold">{classDetail?.department.school.name ?? 'Loading…'}</p></div></CardContent></Card>
          <Card className="md:col-span-3"><CardContent className="p-6"><div className="flex items-center gap-2 text-slate-700 dark:text-slate-200"><CalendarDays className="h-5 w-5 text-amber-600" /><span className="font-medium">Batch: {classDetail?.department.school.batch.name ?? 'Loading…'}</span></div><p className="mt-2 text-sm text-slate-500">Use the Students and Exams tabs to manage this class while preserving the hierarchy in the URL.</p></CardContent></Card>
        </div>
      )}

      {activeTab === 'students' && <StudentsView role="admin" classId={classId} className={classDetail?.name} embedded />}

      {activeTab === 'exams' && (
        <Card className="overflow-hidden border-slate-200 dark:border-slate-800">
          <EnterpriseTable columns={mappingColumns} dataSource={mappings} rowKey={(mapping) => mapping.id!} loading={loading} emptyText="No active exams are scheduled for this class." pagination={{ current: 1, pageSize: 100, total: mappingsTotal, hideOnSinglePage: true }} />
        </Card>
      )}
    </div>
  );
}
