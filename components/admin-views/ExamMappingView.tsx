'use client';

import React, { useDeferredValue, useEffect, useState } from 'react';
import type { TableColumnsType } from 'antd';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Pagination } from '@/components/common/Pagination';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MoreVertical, Edit, Trash2, CalendarPlus, MapPin } from 'lucide-react';
import { useAdminStore } from '@/store/adminStore';
import { ExamMapping, Exam } from '@/types/admin';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ExamMappingFormModal } from './modals/ExamMappingFormModal';
import { ExportMenu } from '@/components/common/ExportMenu';
import { EnterpriseTable } from '@/components/common/EnterpriseTable';

const MAPPING_EXPORT_COLUMNS = ['Exam', 'Class', 'Date', 'Start Time', 'End Time', 'Timezone', 'Hall', 'Status', 'Grace (min)'];
const PAGE_SIZE = 10;

type ListTab = 'active' | 'test' | 'archived';

export function ExamMappingView() {
  const { exams, examMappings, examMappingsMeta, examMappingCounts, isLoading, fetchExams, fetchExamMappings, deleteExamMapping } = useAdminStore();

  const [formOpen, setFormOpen] = useState(false);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [mappingToEdit, setMappingToEdit] = useState<ExamMapping | null>(null);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [mappingToDelete, setMappingToDelete] = useState<string | null>(null);

  const [examTab, setExamTab] = useState<'active' | 'test'>('active');
  const [examPage, setExamPage] = useState(1);

  const [mappingTab, setMappingTab] = useState<ListTab>('active');
  const [mappingSearch, setMappingSearch] = useState('');
  const [mappingPage, setMappingPage] = useState(1);
  const [mappingPageSize, setMappingPageSize] = useState(20);
  const [mappingSortBy, setMappingSortBy] = useState('date');
  const [mappingSortOrder, setMappingSortOrder] = useState<'asc' | 'desc'>('desc');
  const deferredMappingSearch = useDeferredValue(mappingSearch);

  useEffect(() => {
    fetchExams();
  }, [fetchExams]);
  useEffect(() => {
    fetchExamMappings({ page: mappingPage, pageSize: mappingPageSize, search: deferredMappingSearch || undefined, tab: mappingTab, sortBy: mappingSortBy, order: mappingSortOrder });
  }, [deferredMappingSearch, fetchExamMappings, mappingPage, mappingPageSize, mappingSortBy, mappingSortOrder, mappingTab]);

  const selectedExam = exams.find((e) => e.id === selectedExamId) || null;
  const publishedExams = exams.filter((exam) => exam.status === 'Published');

  const examsByTab = publishedExams.filter((exam) => (examTab === 'test' ? !!exam.isTestExam : !exam.isTestExam));
  const examTestCount = publishedExams.filter((exam) => exam.isTestExam).length;
  const examTotalRecords = examsByTab.length;
  const examStartIndex = (examPage - 1) * PAGE_SIZE;
  const currentExams = examsByTab.slice(examStartIndex, examStartIndex + PAGE_SIZE);

  const mappingTestCount = examMappingCounts.test;
  const mappingArchivedCount = examMappingCounts.archived;

  const handleMap = (examId: string) => {
    setSelectedExamId(examId);
    setMappingToEdit(null);
    setFormOpen(true);
  };

  const handleEdit = (mapping: ExamMapping) => {
    setSelectedExamId(mapping.examId);
    setMappingToEdit(mapping);
    setFormOpen(true);
  };

  const handleDeleteClick = (id: string) => {
    setMappingToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (mappingToDelete) {
      await deleteExamMapping(mappingToDelete);
      setDeleteConfirmOpen(false);
      setMappingToDelete(null);
    }
  };

  const mappingColumns: TableColumnsType<ExamMapping> = [
    { title: 'Exam', dataIndex: 'examTitle', key: 'examTitle', sorter: true, width: 240, render: (value) => <span className="font-medium">{value}</span> },
    { title: 'Class', dataIndex: 'className', key: 'className', sorter: true, width: 180 },
    { title: 'Date', dataIndex: 'date', key: 'date', sorter: true, width: 140, render: (value) => new Date(value).toLocaleDateString() },
    { title: 'Time', key: 'time', width: 170, render: (_, mapping) => `${mapping.startTime} – ${mapping.endTime}` },
    { title: 'Hall', dataIndex: 'hall', key: 'hall', sorter: true, width: 180, render: (hall) => <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{hall}</span> },
    { title: 'Status', dataIndex: 'status', key: 'status', sorter: true, width: 130, render: (status) => <Badge variant="secondary" className="border-0 bg-blue-100 font-medium text-blue-700 dark:bg-blue-500/20 dark:text-blue-400">{status}</Badge> },
    { title: 'Actions', key: 'actions', width: 90, fixed: 'right', align: 'right', render: (_, mapping) => <DropdownMenu><DropdownMenuTrigger className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><MoreVertical className="h-4 w-4" /></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-40"><DropdownMenuItem className="cursor-pointer" onClick={() => handleEdit(mapping)}><Edit className="mr-2 h-4 w-4 text-blue-500" />Edit</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem className="cursor-pointer text-red-600" onClick={() => handleDeleteClick(mapping.id!)}><Trash2 className="mr-2 h-4 w-4" />Remove</DropdownMenuItem></DropdownMenuContent></DropdownMenu> },
  ];

  const renderExamCard = (exam: Exam) => (
    <div key={exam.id} className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{exam.title}</p>
        <p className="text-xs text-slate-500">{exam.subject} • {exam.mappingCount || 0} mapping{exam.mappingCount === 1 ? '' : 's'}</p>
      </div>
      <Button size="sm" variant="outline" onClick={() => handleMap(exam.id!)} className="shrink-0">
        <CalendarPlus className="w-3.5 h-3.5 mr-1.5" /> Map
      </Button>
    </div>
  );

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Exam Mapping"
        description="Assign exams to classes with a date, time, and hall — this is what schedules the exam for real students."
        breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Exam Mapping' }]}
        showSearch={false}
        actions={
          <ExportMenu
            exportKey="exam-mappings"
            endpoint="/exam-mappings/export"
            columns={MAPPING_EXPORT_COLUMNS}
            filename="exam-mappings"
            disabled={examMappings.length === 0}
          />
        }
      />

      {/* Exams available to map */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
        <CardContent className="p-6 space-y-4">
          <Tabs value={examTab} onValueChange={(v) => { setExamTab(v as 'active' | 'test'); setExamPage(1); }}>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">Exams</h3>
              <TabsList>
                <TabsTrigger value="active">Active</TabsTrigger>
                <TabsTrigger value="test">Test Exams{examTestCount > 0 ? ` (${examTestCount})` : ''}</TabsTrigger>
              </TabsList>
            </div>
            {(['active', 'test'] as const).map((tab) => (
              <TabsContent key={tab} value={tab}>
                {examsByTab.length === 0 ? (
                  <p className="text-sm text-slate-500 mt-2">
                    {tab === 'test' ? 'No test exams are available to map.' : 'No published exams are available. Add all questions and publish an exam before mapping it to a class.'}
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mt-2">
                      {currentExams.map(renderExamCard)}
                    </div>
                    <Pagination currentPage={examPage} totalRecords={examTotalRecords} pageSize={PAGE_SIZE} onPageChange={setExamPage} />
                  </>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      {/* Existing mappings */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
        <div className="px-6 pt-6">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">Scheduled Mappings</h3>
          <Tabs value={mappingTab} onValueChange={(v) => { setMappingTab(v as ListTab); setMappingPage(1); }}>
            <TabsList>
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="test">Test Exams{mappingTestCount > 0 ? ` (${mappingTestCount})` : ''}</TabsTrigger>
              <TabsTrigger value="archived">Archived{mappingArchivedCount > 0 ? ` (${mappingArchivedCount})` : ''}</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <EnterpriseTable
          columns={mappingColumns}
          dataSource={examMappings}
          rowKey={(mapping) => mapping.id!}
          loading={isLoading}
          searchValue={mappingSearch}
          onSearchChange={(value) => { setMappingSearch(value); setMappingPage(1); }}
          searchPlaceholder="Search by exam, class, or hall..."
          emptyText={mappingTab === 'active' ? 'No active mappings. Map an exam to a class above.' : 'No mappings in this view.'}
          pagination={{ current: mappingPage, pageSize: mappingPageSize, total: examMappingsMeta.total, onChange: (next, size) => { setMappingPage(next); setMappingPageSize(size); }, onShowSizeChange: (_, size) => { setMappingPage(1); setMappingPageSize(size); } }}
          onChange={(_, __, sorter) => { const active = Array.isArray(sorter) ? sorter[0] : sorter; const field = active?.columnKey ?? active?.field; if (field) { setMappingSortBy(String(field)); setMappingSortOrder(active.order === 'ascend' ? 'asc' : 'desc'); setMappingPage(1); } }}
        />
      </Card>

      <ExamMappingFormModal
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setTimeout(() => { setMappingToEdit(null); setSelectedExamId(''); }, 200);
        }}
        exam={selectedExam}
        mappingToEdit={mappingToEdit}
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Remove Exam Mapping"
        description="Are you sure you want to remove this mapping? Students in this class will no longer see the exam."
        onConfirm={handleConfirmDelete}
        isLoading={isLoading}
      />
    </div>
  );
}
