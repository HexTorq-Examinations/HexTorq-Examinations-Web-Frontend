'use client';

import React, { useState, useEffect, useDeferredValue } from 'react';
import type { TableColumnsType } from 'antd';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Users, GraduationCap, ClipboardCheck, UserPlus, MoreVertical, Edit, Trash2, Eye, Plus, UploadCloud, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAdminStore } from '@/store/adminStore';
import { Student } from '@/types/admin';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { StudentFormModal } from './modals/StudentFormModal';
import { FileImportStudentsModal } from './modals/FileImportStudentsModal';
import { ExportMenu } from '@/components/common/ExportMenu';
import { EnterpriseTable } from '@/components/common/EnterpriseTable';

const STUDENT_EXPORT_COLUMNS = ['Register Number', 'Name', 'Email', 'Phone', 'Status', 'Extra Time (min)', 'Accessibility Notes'];

interface StudentsViewProps {
  role: 'admin' | 'super-admin';
  classId: string;
  className?: string;
  onBack?: () => void;
  breadcrumbs?: { label: string; href?: string; onClick?: () => void }[];
  embedded?: boolean;
}

export function StudentsView({ role, classId, className, onBack, breadcrumbs, embedded = false }: StudentsViewProps) {
  const isSuperAdmin = role === 'super-admin';
  const { students, studentsMeta, isLoading, fetchStudents, deleteStudent, sendStudentPasswordReset } = useAdminStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [sortBy, setSortBy] = useState('registerNumber');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const deferredSearch = useDeferredValue(searchTerm);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [studentToEdit, setStudentToEdit] = useState<Student | null>(null);

  const [importModalOpen, setImportModalOpen] = useState(false);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<string | null>(null);

  useEffect(() => {
    if (classId) fetchStudents(classId, { page, pageSize, search: deferredSearch || undefined, status: statusFilter === 'all' ? undefined : statusFilter, sortBy, order: sortOrder });
  }, [classId, deferredSearch, fetchStudents, page, pageSize, sortBy, sortOrder, statusFilter]);

  const handleAdd = () => {
    setStudentToEdit(null);
    setEditModalOpen(true);
  };

  const stats = [
    { title: 'Total Students', value: studentsMeta.total, icon: Users, color: 'text-blue-600', bg: 'bg-blue-100' },
    { title: 'Active Students', value: students.filter(s => s.status === 'Active').length, icon: GraduationCap, color: 'text-emerald-600', bg: 'bg-emerald-100' },
    { title: 'Suspended', value: students.filter(s => s.status === 'Suspended').length, icon: ClipboardCheck, color: 'text-red-600', bg: 'bg-red-100' },
    { 
      title: 'New Registrations (24h)', 
      value: students.filter(s => {
        if (!s.createdAt) return false;
        const createdDate = new Date(s.createdAt);
        const oneDayAgo = new Date();
        oneDayAgo.setDate(oneDayAgo.getDate() - 1);
        return createdDate >= oneDayAgo;
      }).length, 
      icon: UserPlus, 
      color: 'text-amber-600', 
      bg: 'bg-amber-100' 
    },
  ];

  const handleEdit = (student: Student) => {
    setStudentToEdit(student);
    setEditModalOpen(true);
  };

  const handleDeleteClick = (id: string) => {
    setStudentToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (studentToDelete) {
      await deleteStudent(studentToDelete);
      setDeleteConfirmOpen(false);
      setStudentToDelete(null);
    }
  };

  const columns: TableColumnsType<Student> = [
    {
      title: 'Register No.', dataIndex: 'registerNumber', key: 'registerNumber', width: 150,
      sorter: true,
      render: (value: string) => <span className="font-medium">{value}</span>,
    },
    {
      title: 'Student', key: 'name', width: 280,
      sorter: true,
      render: (_, student) => <div className="flex flex-col"><span className="font-medium">{student.name}</span><span className="text-xs text-slate-500">{student.email}</span></div>,
    },
    { title: 'Contact', dataIndex: 'phone', key: 'phone', width: 180, sorter: true },
    {
      title: 'Status', dataIndex: 'status', key: 'status', width: 140,
      sorter: true,
      render: (status: Student['status']) => <Badge variant="secondary" className={`${status === 'Active' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400' : status === 'Suspended' ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'} border-0 font-medium`}>{status}</Badge>,
    },
    {
      title: 'Actions', key: 'actions', width: 96, fixed: 'right', align: 'right',
      render: (_, student) => <DropdownMenu><DropdownMenuTrigger className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 focus:outline-none dark:hover:bg-slate-800"><MoreVertical className="h-4 w-4" /></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-48"><DropdownMenuItem className="cursor-pointer"><Eye className="mr-2 h-4 w-4 text-slate-500" /> View Profile</DropdownMenuItem><DropdownMenuItem className="cursor-pointer" onClick={() => handleEdit(student)}><Edit className="mr-2 h-4 w-4 text-blue-500" /> Edit Student</DropdownMenuItem><DropdownMenuItem className="cursor-pointer" onClick={() => sendStudentPasswordReset(student.id!)}><KeyRound className="mr-2 h-4 w-4 text-amber-500" /> Send Password Reset</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem className="cursor-pointer text-red-600 focus:bg-red-50 focus:text-red-600 dark:focus:bg-red-950" onClick={() => handleDeleteClick(student.id!)}><Trash2 className="mr-2 h-4 w-4" /> Delete Record</DropdownMenuItem></DropdownMenuContent></DropdownMenu>,
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      {!embedded && <PageHeader
        title={className ? `Students — ${className}` : 'Student Management'}
        description="Manage student records, assignments, and profiles."
        breadcrumbs={breadcrumbs || [
          { label: isSuperAdmin ? 'Super Admin' : 'Admin', href: `/${role}/dashboard` },
          { label: 'Students' }
        ]}
        showSearch={false}
        actions={
          <div className="flex gap-3">
            {onBack && (
              <Button onClick={onBack} variant="outline">
                Back to Classes
              </Button>
            )}
            <ExportMenu
              exportKey="students"
              endpoint="/students/export"
              columns={STUDENT_EXPORT_COLUMNS}
              filename={`students-${className || classId}`}
              params={{ classId }}
              disabled={students.length === 0}
            />
            <Button onClick={() => setImportModalOpen(true)} variant="outline" className="border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950">
              <UploadCloud className="w-4 h-4 mr-2" /> Import File
            </Button>
            <Button onClick={handleAdd} className="bg-blue-600 hover:bg-blue-700 text-white">
              <Plus className="w-4 h-4 mr-2" /> Add Student
            </Button>
          </div>
        }
      />}

      {embedded && (
        <div className="flex flex-wrap justify-end gap-3">
          <ExportMenu
            exportKey="students"
            endpoint="/students/export"
            columns={STUDENT_EXPORT_COLUMNS}
            filename={`students-${className || classId}`}
            params={{ classId }}
            disabled={students.length === 0}
          />
          <Button onClick={() => setImportModalOpen(true)} variant="outline" className="border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950">
            <UploadCloud className="mr-2 w-4 h-4" /> Import File
          </Button>
          <Button onClick={handleAdd} className="bg-blue-600 text-white hover:bg-blue-700">
            <Plus className="mr-2 w-4 h-4" /> Add Student
          </Button>
        </div>
      )}

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <Card key={i} className="border-slate-200 dark:border-slate-800 shadow-sm">
            <CardContent className="p-6 flex items-center gap-4">
              <div className={`p-4 rounded-xl ${stat.bg} ${stat.color} flex items-center justify-center shrink-0`}>
                <stat.icon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{stat.title}</p>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-50">{stat.value}</h3>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Table Area */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
        <EnterpriseTable
          columns={columns}
          dataSource={students}
          rowKey={(student) => student.id || student.registerNumber}
          loading={isLoading}
          searchValue={searchTerm}
          onSearchChange={(value) => { setSearchTerm(value); setPage(1); }}
          searchPlaceholder="Search name, register no., email, or phone..."
          filters={<select aria-label="Filter students by status" className="h-9 rounded-md border border-slate-200 bg-background px-3 text-sm dark:border-slate-700" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}><option value="all">All statuses</option><option value="Active">Active</option><option value="Inactive">Inactive</option><option value="Suspended">Suspended</option></select>}
          emptyText="No students match the current search or filters."
          pagination={{ current: page, pageSize, total: studentsMeta.total, onChange: (nextPage, nextPageSize) => { setPage(nextPage); setPageSize(nextPageSize); }, showSizeChanger: true, onShowSizeChange: (_, nextPageSize) => { setPage(1); setPageSize(nextPageSize); } }}
          onChange={(_, __, sorter) => {
            const activeSorter = Array.isArray(sorter) ? sorter[0] : sorter;
            const field = activeSorter?.columnKey ?? activeSorter?.field;
            if (field) {
              setSortBy(String(field));
              setSortOrder(activeSorter.order === 'ascend' ? 'asc' : 'desc');
              setPage(1);
            }
          }}
        />
      </Card>

      <StudentFormModal
        open={editModalOpen}
        onOpenChange={(open) => {
          setEditModalOpen(open);
          if (!open) setTimeout(() => setStudentToEdit(null), 200);
        }}
        studentToEdit={studentToEdit}
        classId={classId}
      />

      <FileImportStudentsModal
        open={importModalOpen}
        onOpenChange={setImportModalOpen}
        classId={classId}
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete Student"
        description="Are you sure you want to delete this student record? This action cannot be undone."
        onConfirm={handleConfirmDelete}
        isLoading={isLoading}
      />
    </div>
  );
}
