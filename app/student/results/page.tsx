'use client';

import { useDeferredValue, useEffect, useState } from 'react';
import type { TableColumnsType } from 'antd';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Trophy, TrendingUp, BarChart2, FileText, Download, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { EnterpriseTable } from '@/components/common/EnterpriseTable';
import { api } from '@/lib/api';
import { useExamStore } from '@/store/examStore';

const gradeColor: Record<string, string> = {
  'A+': 'bg-emerald-100 text-emerald-700 border-emerald-200',
  'A': 'bg-green-100 text-green-700 border-green-200',
  'B+': 'bg-blue-100 text-blue-700 border-blue-200',
  'B': 'bg-indigo-100 text-indigo-700 border-indigo-200',
  'C': 'bg-amber-100 text-amber-700 border-amber-200',
  'F': 'bg-red-100 text-red-700 border-red-200',
};

const gradeFromPct = (pct: number) => (pct > 90 ? 'A+' : pct > 80 ? 'A' : pct > 70 ? 'B+' : pct > 60 ? 'B' : 'C');

interface StudentResultRow {
  key: string;
  examId: string;
  exam: string;
  subject: string;
  date: string;
  score: number | null;
  total: number;
  grade: string | null;
  status: 'Published' | 'Pending Evaluation';
}

export default function StudentResults() {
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
      status: statusFilter === 'all' ? undefined : statusFilter,
      excludeTests: true,
      sortBy,
      order: sortOrder,
    });
  }, [deferredSearch, fetchExamHistoryPage, page, pageSize, sortBy, sortOrder, statusFilter]);

  // Scores/grades are only computed for exams the Admin has actually published a
  // Result for (resultStatus, from the server) — score is null otherwise, and we
  // never guess or reveal a percentage from it.
  const results: StudentResultRow[] = examHistoryPage.map((history) => {
    const isPublished = history.resultStatus === 'Published' && history.score !== null;
    const scorePct = isPublished && history.totalMarks ? (history.score! / history.totalMarks) * 100 : null;

    return {
      key: `${history.examId}-${history.date}`,
      examId: history.examId,
      exam: history.examTitle || 'Unknown Exam',
      subject: history.examSubject || 'Unknown',
      date: new Date(history.date).toLocaleDateString(),
      score: isPublished ? history.score! : null,
      total: history.totalMarks || 0,
      grade: scorePct !== null ? gradeFromPct(scorePct) : null,
      status: isPublished ? 'Published' : 'Pending Evaluation',
    };
  });

  const overallPct = examHistorySummary.totalPossible > 0
    ? Math.round((examHistorySummary.totalObtained / examHistorySummary.totalPossible) * 100)
    : 0;
  const bestGrade = examHistorySummary.bestScorePercent !== null
    ? gradeFromPct(examHistorySummary.bestScorePercent)
    : '—';

  const metrics = [
    { title: 'Exams Completed', value: examHistorySummary.totalCompleted.toString(), icon: FileText, color: 'text-blue-600', bg: 'bg-blue-100' },
    { title: 'Overall Score', value: `${overallPct}%`, icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-100' },
    { title: 'Best Grade', value: bestGrade, icon: Trophy, color: 'text-amber-600', bg: 'bg-amber-100' },
    { title: 'Pending Results', value: examHistorySummary.pendingCount.toString(), icon: BarChart2, color: 'text-purple-600', bg: 'bg-purple-100' },
  ];

  const handleDownload = async (examId: string, exam: string) => {
    const { data } = await api.get(`/exams/${examId}/scorecard.pdf`, { responseType: 'blob' });
    const href = URL.createObjectURL(data);
    const anchor = document.createElement('a');
    anchor.href = href; anchor.download = `${exam}-scorecard.pdf`; anchor.click();
    URL.revokeObjectURL(href);
  };

  const columns: TableColumnsType<StudentResultRow> = [
    { title: 'Exam', dataIndex: 'exam', key: 'examTitle', sorter: true, width: 260, render: (value) => <span className="font-semibold">{value}</span> },
    { title: 'Subject', dataIndex: 'subject', key: 'examSubject', sorter: true, width: 170 },
    { title: 'Date', dataIndex: 'date', key: 'date', sorter: true, width: 140 },
    {
      title: 'Score',
      dataIndex: 'score',
      key: 'score',
      sorter: true,
      width: 170,
      render: (_, result) => result.status === 'Published' ? (
        <div className="min-w-[90px] space-y-1">
          <span className="font-semibold">{result.score}/{result.total}</span>
          <Progress value={result.total > 0 ? (result.score! / result.total) * 100 : 0} className="h-1.5" />
        </div>
      ) : (
        <span className="text-xs text-slate-400">Awaiting publication</span>
      ),
    },
    {
      title: 'Grade',
      dataIndex: 'grade',
      key: 'grade',
      width: 100,
      render: (grade: string | null) => grade ? <Badge variant="outline" className={gradeColor[grade] || ''}>{grade}</Badge> : <span className="text-xs text-slate-400">—</span>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      sorter: true,
      width: 170,
      render: (status: StudentResultRow['status']) => (
        <Badge variant="outline" className={status === 'Published' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}>
          {status}
        </Badge>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      fixed: 'right',
      align: 'right',
      render: (_, result) => result.status === 'Published' ? (
        <Button variant="ghost" size="sm" onClick={() => handleDownload(result.examId, result.exam)} className="text-blue-600 hover:bg-blue-50 hover:text-blue-700">
          <Download className="mr-1 h-4 w-4" /> PDF
        </Button>
      ) : (
        <span className="px-3 text-xs text-slate-400">Pending</span>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="My Results"
        description="View your examination results and performance analytics."
        breadcrumbs={[{ label: 'Student', href: '/student/dashboard' }, { label: 'Results' }]}
        showSearch={false}
      />

      {/* Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metrics.map((m, i) => (
          <Card key={i} className="hover:shadow-md transition-shadow border-slate-200 dark:border-slate-800">
            <CardContent className="p-6 flex items-center gap-4">
              <div className={`p-4 rounded-xl ${m.bg} dark:bg-opacity-20`}>
                <m.icon className={`w-8 h-8 ${m.color}`} />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{m.title}</p>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{m.value}</h3>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Results Table */}
        <div className="lg:col-span-8">
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <CardHeader className="pb-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-lg font-bold">Examination Results</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <EnterpriseTable
                columns={columns}
                dataSource={results}
                rowKey={(result) => result.key}
                loading={isExamHistoryLoading}
                searchValue={searchTerm}
                onSearchChange={(value) => { setSearchTerm(value); setPage(1); }}
                searchPlaceholder="Search results by exam or subject..."
                filters={(
                  <select
                    aria-label="Filter results by status"
                    className="h-9 rounded-md border border-slate-200 bg-background px-3 text-sm dark:border-slate-700"
                    value={statusFilter}
                    onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}
                  >
                    <option value="all">All statuses</option>
                    <option value="Published">Published</option>
                    <option value="Pending Evaluation">Pending Evaluation</option>
                  </select>
                )}
                emptyText="No results match the current filters."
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

        {/* Performance Summary */}
        <div className="lg:col-span-4 space-y-6">

          {/* Overall Performance */}
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
            <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500" /> Overall Performance
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="text-center">
                <div className="text-5xl font-bold text-slate-900 dark:text-slate-100">{overallPct}%</div>
                <p className="text-slate-500 mt-1 text-sm">Cumulative Score (Published Only)</p>
              </div>
              <Progress value={overallPct} className="h-3 mt-2" />
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="text-center p-3 bg-slate-50 dark:bg-slate-900 rounded-xl">
                  <p className="text-xs text-slate-500 mb-1">Published</p>
                  <p className="font-bold text-slate-900 dark:text-slate-100">{examHistorySummary.publishedCount}</p>
                </div>
                <div className="text-center p-3 bg-slate-50 dark:bg-slate-900 rounded-xl">
                  <p className="text-xs text-slate-500 mb-1">Pending</p>
                  <p className="font-bold text-amber-600">{examHistorySummary.pendingCount}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Subject Scores */}
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
            <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-base font-bold">Subject Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              {examHistorySummary.subjects.length === 0 ? (
                <p className="text-sm text-slate-400">No published results yet.</p>
              ) : (
                examHistorySummary.subjects.map((subject) => (
                  <div key={subject.subject}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium text-slate-700 dark:text-slate-300 truncate">{subject.subject}</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{subject.percent}%</span>
                    </div>
                    <Progress value={subject.percent} className="h-2" />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
