'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PageHeader } from '@/components/common/PageHeader';
import { HierarchyGrid } from '@/components/admin-views/HierarchyGrid';
import { EmptyState } from '@/components/common/EmptyState';
import { FolderOpen } from 'lucide-react';
import { useAcademicStore } from '@/store/academicStore';

type Level = 'schools' | 'departments' | 'classes';

export default function AdminStudents() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    selectedBatchId, batches,
    schools, departments, classes,
    lastStudentsPath,
    fetchSchools, fetchDepartments, fetchClasses,
    addSchool, updateSchool, deleteSchool,
    addDepartment, updateDepartment, deleteDepartment,
    addClass, updateClass, deleteClass,
    isLoading,
  } = useAcademicStore();

  const [level, setLevel] = useState<Level>('schools');
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(null);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string | null>(null);

  const selectedBatch = batches.find((b) => b.id === selectedBatchId);
  const selectedSchool = schools.find((s) => s.id === selectedSchoolId);
  const selectedDepartment = departments.find((d) => d.id === selectedDepartmentId);
  const requestedSchoolId = searchParams.get('schoolId');
  const requestedDepartmentId = searchParams.get('departmentId');
  const resetHierarchy = searchParams.get('reset') === '1';

  const classGroups = useMemo(() => {
    const groups = new Map<string, { key: string; label: string; order: number; year: number; items: typeof classes }>();
    for (const classItem of classes) {
      const level = classItem.degreeLevel || 'UG';
      const year = classItem.yearOfStudy || 99;
      const key = `${level}-${year}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          label: `${level} · ${year === 99 ? 'Year not set' : `Year ${year}`}`,
          order: level === 'UG' ? 0 : level === 'PG' ? 1 : 2,
          year,
          items: [],
        });
      }
      groups.get(key)!.items.push(classItem);
    }
    return [...groups.values()]
      .sort((a, b) => a.order - b.order || a.year - b.year)
      .map((group) => ({
        key: group.key,
        label: group.label,
        items: group.items,
        description: `${group.items.length} class${group.items.length === 1 ? '' : 'es'} · ${group.items.reduce((total, classItem) => total + (classItem.studentCount || 0), 0)} students`,
      }));
  }, [classes]);

  // The URL is the source of truth for restored drill-down state. Loading each
  // ancestor in sequence prevents an earlier request from overwriting the class
  // level after a user returns from a class workspace.
  useEffect(() => {
    let cancelled = false;
    const restoreHierarchy = async () => {
      if (!resetHierarchy && !requestedSchoolId && !requestedDepartmentId && lastStudentsPath) {
        router.replace(lastStudentsPath);
        return;
      }
      if (selectedBatchId) await fetchSchools(selectedBatchId);
      if (cancelled) return;
      if (!selectedBatchId || !requestedSchoolId) {
        setSelectedSchoolId(null);
        setSelectedDepartmentId(null);
        setLevel('schools');
        return;
      }

      await fetchDepartments(requestedSchoolId);
      if (cancelled) return;
      setSelectedSchoolId(requestedSchoolId);
      if (!requestedDepartmentId) {
        setSelectedDepartmentId(null);
        setLevel('departments');
        return;
      }

      await fetchClasses(requestedDepartmentId);
      if (cancelled) return;
      setSelectedDepartmentId(requestedDepartmentId);
      setLevel('classes');
    };
    restoreHierarchy();
    return () => { cancelled = true; };
  }, [fetchClasses, fetchDepartments, fetchSchools, lastStudentsPath, requestedDepartmentId, requestedSchoolId, resetHierarchy, router, selectedBatchId]);

  // Jumps to any level in the trail, clearing everything deeper than it —
  // used by both the breadcrumb links and the innermost "Back" button, so
  // the whole drill-down can always be reset back to any ancestor level.
  const goToLevel = (target: Level) => {
    if (target === 'schools') {
      setSelectedSchoolId(null);
      setSelectedDepartmentId(null);
    } else if (target === 'departments') {
      setSelectedDepartmentId(null);
    } else if (target === 'classes') {
    }
    setLevel(target);
    if (target === 'schools') router.replace('/admin/students?reset=1');
    else if (target === 'departments' && selectedSchoolId) router.replace(`/admin/students?schoolId=${selectedSchoolId}`);
    else if (target === 'classes' && selectedSchoolId && selectedDepartmentId) router.replace(`/admin/students?schoolId=${selectedSchoolId}&departmentId=${selectedDepartmentId}`);
  };

  const goToSchool = (id: string) => {
    setSelectedSchoolId(id);
    setLevel('departments');
    fetchDepartments(id);
    router.replace(`/admin/students?schoolId=${id}`);
  };

  const goToDepartment = (id: string) => {
    setSelectedDepartmentId(id);
    setLevel('classes');
    fetchClasses(id);
    router.replace(`/admin/students?schoolId=${selectedSchoolId}&departmentId=${id}`);
  };

  const goToClass = (id: string) => {
    router.push(`/admin/students/${id}`);
  };

  const breadcrumbs = [
    { label: 'Admin', href: '/admin/dashboard' },
    { label: 'Students', onClick: () => goToLevel('schools') },
    ...(selectedBatch ? [{ label: selectedBatch.name }] : []),
    ...(level !== 'schools' && selectedSchool
      ? [{ label: selectedSchool.name, ...(level !== 'departments' ? { onClick: () => goToLevel('departments') } : {}) }]
      : []),
    ...(level === 'classes' && selectedDepartment
      ? [{ label: selectedDepartment.name, ...(level !== 'classes' ? { onClick: () => goToLevel('classes') } : {}) }]
      : []),
  ];

  if (!selectedBatchId) {
    return (
      <div className="space-y-6 pb-10">
        <PageHeader title="Student Management" description="Manage the academic structure and student records." breadcrumbs={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Students' }]} showSearch={false} />
        <EmptyState
          title="No batch selected"
          description="Create a batch first, then select it from the dropdown in the navbar to manage its schools, departments, classes, and students."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={
          level === 'schools' ? `Schools — ${selectedBatch?.name ?? ''}`
          : level === 'departments' ? `Departments — ${selectedSchool?.name ?? ''}`
          : `Classes — ${selectedDepartment?.name ?? ''}`
        }
        description="Drill in to manage schools, departments, classes, and students for the selected batch."
        breadcrumbs={breadcrumbs}
        showSearch={false}
        actions={
          level !== 'schools' ? (
            <button
              onClick={() => {
                if (level === 'departments') goToLevel('schools');
                else if (level === 'classes') goToLevel('departments');
              }}
              className="text-sm font-medium text-blue-600 hover:underline"
            >
              ← Back
            </button>
          ) : undefined
        }
      />

      {!selectedBatchId ? (
        <EmptyState
          icon={<FolderOpen className="h-10 w-10" />}
          title="No Batch Selected"
          description="Please create or select a batch from the top navigation bar to start managing your academic hierarchy."
        />
      ) : level === 'schools' && (
        <HierarchyGrid
          itemLabel="School"
          childLabel="department"
          items={schools}
          isLoading={isLoading}
          emptyDescription="Create a school under this batch to get started."
          onSelect={goToSchool}
          onAdd={(name) => addSchool(name, selectedBatchId)}
          onEdit={updateSchool}
          onDelete={deleteSchool}
        />
      )}

      {level === 'departments' && selectedSchoolId && (
        <HierarchyGrid
          itemLabel="Department"
          childLabel="class"
          items={departments}
          isLoading={isLoading}
          emptyDescription="Create a department under this school to get started."
          onSelect={goToDepartment}
          onAdd={(name) => addDepartment(name, selectedSchoolId)}
          onEdit={updateDepartment}
          onDelete={deleteDepartment}
        />
      )}

      {level === 'classes' && selectedDepartmentId && (
        <HierarchyGrid
          itemLabel="Class"
          items={classes}
          groups={classGroups}
          isLoading={isLoading}
          emptyDescription="Create a class under this department to add students."
          requireYearOfStudy
          requireDegreeLevel
          onSelect={goToClass}
          onAdd={(name, yearOfStudy, degreeLevel) => addClass(name, selectedDepartmentId, yearOfStudy!, degreeLevel || 'UG')}
          onEdit={(id, name, yearOfStudy, degreeLevel) => updateClass(id, name, yearOfStudy!, degreeLevel || 'UG')}
          onDelete={deleteClass}
        />
      )}
    </div>
  );
}
