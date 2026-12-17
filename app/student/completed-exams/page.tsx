'use client';

import { useDeferredValue, useEffect, useState } from 'react';
import type { TableColumnsType } from 'antd';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { CheckCircle2, Clock, CalendarCheck, FileText, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EnterpriseTable } from '@/components/common/EnterpriseTable';
import { useExamStore } from '@/store/examStore';
import { api } from '@/lib/api';
import { toast } from 'sonner';

interface CompletedExamRow {
  key: string;
  examId: string;
  title: string;
  subject: string;
  dateValue: number;
  date: string;
  duration: string;
  status: 'Submitted' | 'Terminated';
  isPublished: boolean;
}

export default function StudentCompletedExams() {
  const {
    examHistoryPage,
    examHistoryMeta,
    examHistorySummary,
    isExamHistoryLoading,
    fetchExamHistoryPage,
  } = useExamStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const deferredSearch = useDeferredValue(searchTerm);

  useEffect(() => {
    fetchExamHistoryPage({
      page,
      pageSize,
      search: deferredSearch || undefined,
      attemptStatus: statusFilter === 'all' ? undefined : statusFilter,
      sortBy,
      order: sortOrder,
    });
  }, [deferredSearch, fetchExamHistoryPage, page, pageSize, sortBy, sortOrder, statusFilter]);

  const completedExams: CompletedExamRow[] = examHistoryPage.map((history) => ({
    key: `${history.examId}-${history.date}`,
    examId: history.examId,
    title: history.examTitle || 'Unknown Exam',
    subject: history.examSubject || 'Unknown',
    dateValue: history.date,
    date: new Date(history.date).toLocaleDateString(),
    duration: history.examDuration ? `${(history.examDuration / 60).toFixed(1)} Hours` : '-',
    status: history.status === 'TERMINATED' ? 'Terminated' : 'Submitted',
    isPublished: history.resultStatus === 'Published',
  }));

  const handleViewDetails = async (examId: string, title: string, isPublished: boolean) => {
    if (!isPublished) {
      toast.info('Results for this exam have not been published yet.');
      return;
    }
    try {
      const { data } = await api.get(`/exams/${examId}/scorecard.pdf`, { responseType: 'blob' });
      const href = URL.createObjectURL(data);
      const anchor = document.createElement('a');
      anchor.href = href;
      anchor.download = `${title}-scorecard.pdf`;
      anchor.click();
      URL.revokeObjectURL(href);
    } catch {
      toast.error('Unable to download the scorecard right now.');
    }
  };

  const columns: TableColumnsType<CompletedExamRow> = [
    {
      title: 'Exam',
      dataIndex: 'title',
      key: 'examTitle',
      sorter: true,
      width: 280,
      render: (value) => <span className="font-semibold">{value}</span>,
    },
    { title: 'Subject', dataIndex: 'subject', key: 'examSubject', sorter: true, width: 180 },
    { title: 'Date', dataIndex: 'date', key: 'date', sorter: true, width: 150 },
    { title: 'Duration', dataIndex: 'duration', key: 'examDuration', sorter: true, width: 140 },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      sorter: true,
      width: 130,
      render: (status: CompletedExamRow['status']) => (
        <Badge
          variant="outline"
          className={status === 'Submitted'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400'
            : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-400'}
        >
          {status}
        </Badge>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 140,
      fixed: 'right',
      align: 'right',
      render: (_, exam) => (
        <Button
          variant="ghost"
          className="h-8 text-blue-600 hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950/50"
          onClick={() => handleViewDetails(exam.examId, exam.title, exam.isPublished)}
        >
          <FileText className="mr-2 h-4 w-4" /> {exam.isPublished ? 'Details' : 'Pending'}
        </Button>
      ),
    },
  ];

  const totalHours = examHistorySummary.totalDurationMinutes / 60;

  const metrics = [
    { title: 'Completed Exams', value: examHistorySummary.totalCompleted.toString(), icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-100' },
    { title: 'Total Hours Spent', value: totalHours.toFixed(1), icon: Clock, color: 'text-purple-600', bg: 'bg-purple-100' },
    { title: 'Last Exam Date', value: examHistorySummary.lastExamAt ? new Date(examHistorySummary.lastExamAt).toLocaleDateString() : '-', icon: CalendarCheck, color: 'text-blue-600', bg: 'bg-blue-100' },
  ];

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Completed Exams"
        description="View examinations that you have successfully submitted."
        breadcrumbs={[{ label: 'Student', href: '/student/dashboard' }, { label: 'Completed Exams' }]}
        showSearch={false}
      />

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {metrics.map((stat, i) => (
          <Card key={i} className="hover:shadow-md transition-shadow border-slate-200 dark:border-slate-800">
            <CardContent className="p-6 flex items-center gap-4">
              <div className={`p-4 rounded-xl ${stat.bg} dark:bg-opacity-20`}>
                <stat.icon className={`w-8 h-8 ${stat.color} dark:text-opacity-80`} />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{stat.title}</p>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stat.value}</h3>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

        {/* Main Content (70%) */}
        <div className="lg:col-span-8 space-y-6">
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <CardContent className="p-0">
              <EnterpriseTable
                columns={columns}
                dataSource={completedExams}
                rowKey={(exam) => exam.key}
                loading={isExamHistoryLoading}
                searchValue={searchTerm}
                onSearchChange={(value) => { setSearchTerm(value); setPage(1); }}
                searchPlaceholder="Search completed exams..."
                filters={(
                  <select
                    aria-label="Filter by submission status"
                    className="h-9 rounded-md border border-slate-200 bg-background px-3 text-sm dark:border-slate-700"
                    value={statusFilter}
                    onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}
                  >
                    <option value="all">All outcomes</option>
                    <option value="COMPLETED">Submitted</option>
                    <option value="TERMINATED">Terminated</option>
                  </select>
                )}
                emptyText="No completed exams match the current filters."
                pagination={{
                  current: page,
                  pageSize,
                  total: examHistoryMeta.total,
                  onChange: (next, size) => { setPage(next); setPageSize(size); },
                  onShowSizeChange: (_, size) => { setPage(1); setPageSize(size); },
                }}
                onChange={(_, __, sorter) => {
                  const active = Array.isArray(sorter) ? sorter[0] : sorter;
                  const field = active?.columnKey ?? active?.field;
                  if (field) {
                    setSortBy(String(field));
                    setSortOrder(active.order === 'ascend' ? 'asc' : 'desc');
                    setPage(1);
                  }
                }}
              />
            </CardContent>
          </Card>
        </div>

        {/* Right Sidebar (30%) */}
        <div className="lg:col-span-4 space-y-6">
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm bg-slate-50/50 dark:bg-slate-900/50">
            <CardContent className="p-6 text-center">
              <div className="mx-auto w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mb-4">
                <Download className="h-8 w-8 text-blue-600" />
              </div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-2">Download All Submissions</h3>
              <p className="text-sm text-slate-500 mb-4">Get a ZIP file containing the proof of submission for all your completed exams.</p>
              <Button className="w-full bg-blue-600 hover:bg-blue-700">
                Generate Archive
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
