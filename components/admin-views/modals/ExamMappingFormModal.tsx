import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAdminStore } from '@/store/adminStore';
import { useAcademicStore } from '@/store/academicStore';
import { Batch, Department, Exam, ExamMapping, School, SchoolClass } from '@/types/admin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ApiErrorWithRows } from '@/lib/api';
import { api } from '@/lib/api';
import { Trash2, Users } from 'lucide-react';

interface ExamMappingFormModalProps { open: boolean; onOpenChange: (open: boolean) => void; exam: Exam | null; mappingToEdit?: ExamMapping | null; }
type PickerStudent = { id: string; name: string; registerNumber: string; classId: string };
type SelectedClass = { id: string; name: string; schoolName: string; departmentName: string; students: PickerStudent[] };

export function ExamMappingFormModal({ open, onOpenChange, exam, mappingToEdit }: ExamMappingFormModalProps) {
  const { addExamMapping, updateExamMapping, isLoading } = useAdminStore();
  const { selectedBatchId } = useAcademicStore();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchId, setBatchId] = useState(selectedBatchId || '');
  const [schools, setSchools] = useState<School[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [schoolId, setSchoolId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [selectedClasses, setSelectedClasses] = useState<SelectedClass[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [studentSearch, setStudentSearch] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState('all');
  const [lastSelectedStudent, setLastSelectedStudent] = useState<{ id: string; classId: string } | null>(null);
  const dragSelecting = useRef(false);
  const [date, setDate] = useState(''); const [startTime, setStartTime] = useState(''); const [endTime, setEndTime] = useState('');
  const [hall, setHall] = useState('Virtual'); const [graceMinutes, setGraceMinutes] = useState(0);
  const [error, setError] = useState(''); const [overlapPending, setOverlapPending] = useState(false);

  const selectedStudentCount = selectedStudentIds.size;
  const selectedClassCount = selectedClasses.length;
  const classSelections = useMemo(() => selectedClasses.map((item) => ({ classId: item.id, studentIds: item.students.filter((student) => selectedStudentIds.has(student.id)).map((student) => student.id) })).filter((item) => item.studentIds.length), [selectedClasses, selectedStudentIds]);
  const visibleClassSections = useMemo(() => selectedClasses
    .filter((selectedClass) => studentClassFilter === 'all' || selectedClass.id === studentClassFilter)
    .map((selectedClass) => ({ ...selectedClass, students: selectedClass.students.filter((student) => `${student.name} ${student.registerNumber}`.toLowerCase().includes(studentSearch.trim().toLowerCase())) }))
    .filter((selectedClass) => selectedClass.students.length > 0), [selectedClasses, studentClassFilter, studentSearch]);
  const visibleStudents = useMemo(() => visibleClassSections.flatMap((selectedClass) => selectedClass.students), [visibleClassSections]);
  const classesByYear = useMemo(() => {
    const inferredYear = (schoolClass: SchoolClass) => {
      if (schoolClass.yearOfStudy) return schoolClass.yearOfStudy;
      const match = schoolClass.name.match(/^(I|II|III|IV|V)\s*-/i);
      return ({ I: 1, II: 2, III: 3, IV: 4, V: 5 } as Record<string, number>)[match?.[1]?.toUpperCase() || ''] || 99;
    };
    const labels: Record<number, string> = { 1: 'I Year', 2: 'II Year', 3: 'III Year', 4: 'IV Year', 5: 'V Year', 99: 'Other classes' };
    const groups = new Map<number, SchoolClass[]>();
    classes.forEach((schoolClass) => {
      const year = inferredYear(schoolClass);
      groups.set(year, [...(groups.get(year) || []), schoolClass]);
    });
    return [...groups.entries()]
      .sort(([left], [right]) => left - right)
      .map(([year, schoolClasses]) => ({ year, label: labels[year], classes: schoolClasses.sort((left, right) => left.name.localeCompare(right.name)) }));
  }, [classes]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      setError(''); setOverlapPending(false);
      if (mappingToEdit) { setDate(mappingToEdit.date.slice(0, 10)); setStartTime(mappingToEdit.startTime); setEndTime(mappingToEdit.endTime); setHall(mappingToEdit.hall); setGraceMinutes(mappingToEdit.graceMinutes || 0); }
      else { setSelectedClasses([]); setSelectedStudentIds(new Set()); setDate(''); setStartTime(''); setEndTime(''); setHall('Virtual'); setGraceMinutes(0); }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, mappingToEdit]);

  useEffect(() => {
    if (!pickerOpen) return;
    api.get('/batches').then(({ data }) => {
      setBatches(data);
      const initialBatchId = batchId || selectedBatchId || data[0]?.id || '';
      if (initialBatchId) { setBatchId(initialBatchId); return api.get('/schools', { params: { batchId: initialBatchId } }); }
      return null;
    }).then((response) => { if (response) setSchools(response.data); });
  // The picker only needs its initial academic hierarchy when opened.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickerOpen]);

  useEffect(() => {
    const stopDragging = () => { dragSelecting.current = false; };
    window.addEventListener('pointerup', stopDragging);
    return () => window.removeEventListener('pointerup', stopDragging);
  }, []);

  const chooseBatch = async (id: string) => { setBatchId(id); setSchoolId(''); setDepartmentId(''); setDepartments([]); setClasses([]); const { data } = await api.get('/schools', { params: { batchId: id } }); setSchools(data); };
  const chooseSchool = async (id: string) => { setSchoolId(id); setDepartmentId(''); setClasses([]); const { data } = await api.get('/departments', { params: { schoolId: id } }); setDepartments(data); };
  const chooseDepartment = async (id: string) => { setDepartmentId(id); const { data } = await api.get('/classes', { params: { departmentId: id } }); setClasses(data); };
  const addClass = async (selectedClassId: string) => {
    const pickedClass = classes.find((item) => item.id === selectedClassId); const pickedSchool = schools.find((item) => item.id === schoolId); const pickedDepartment = departments.find((item) => item.id === departmentId);
    if (!pickedClass?.id || !pickedSchool || !pickedDepartment || selectedClasses.some((item) => item.id === pickedClass.id)) return;
    const { data } = await api.get('/students', { params: { classId: pickedClass.id, ...(exam?.id ? { unattemptedExamId: exam.id } : {}) } });
    const students = [...(data as PickerStudent[])].sort((left, right) =>
      left.registerNumber.localeCompare(right.registerNumber, undefined, { numeric: true, sensitivity: 'base' })
      || left.name.localeCompare(right.name, undefined, { sensitivity: 'base' }),
    );
    if (!students.length) {
      setError(`All students in ${pickedClass.name} have already started this exam.`);
      return;
    }
    setSelectedClasses((current) => [...current, { id: pickedClass.id!, name: pickedClass.name, schoolName: pickedSchool.name, departmentName: pickedDepartment.name, students }]);
    setSelectedStudentIds((current) => new Set([...current, ...students.map((student) => student.id)]));
  };
  const removeClass = (id: string) => setSelectedClasses((current) => {
    const removed = current.find((item) => item.id === id); if (removed) setSelectedStudentIds((ids) => new Set([...ids].filter((studentId) => !removed.students.some((student) => student.id === studentId))));
    return current.filter((item) => item.id !== id);
  });
  const toggleStudent = (id: string) => setSelectedStudentIds((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const setClassStudents = (selectedClass: SelectedClass, selected: boolean) => setSelectedStudentIds((current) => { const next = new Set(current); selectedClass.students.forEach((student) => selected ? next.add(student.id) : next.delete(student.id)); return next; });
  const setVisibleStudents = (selected: boolean) => setSelectedStudentIds((current) => { const next = new Set(current); visibleStudents.forEach((student) => selected ? next.add(student.id) : next.delete(student.id)); return next; });
  const handleStudentPointerDown = (event: React.PointerEvent<HTMLTableRowElement>, student: PickerStudent, selectedClass: SelectedClass) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const classStudents = selectedClass.students;
    if (event.shiftKey && lastSelectedStudent?.classId === selectedClass.id) {
      const start = classStudents.findIndex((item) => item.id === lastSelectedStudent.id); const end = classStudents.findIndex((item) => item.id === student.id);
      if (start >= 0 && end >= 0) setSelectedStudentIds((current) => { const next = new Set(current); classStudents.slice(Math.min(start, end), Math.max(start, end) + 1).forEach((item) => next.add(item.id)); return next; });
    } else if (event.ctrlKey || event.metaKey) {
      toggleStudent(student.id);
    } else {
      // A picker search is only a view/filter. Selecting a result must add it
      // to the accumulated assignment, not discard students selected through
      // an earlier search.
      setSelectedStudentIds((current) => new Set([...current, student.id]));
      dragSelecting.current = true;
    }
    setLastSelectedStudent({ id: student.id, classId: selectedClass.id });
  };
  const handleStudentPointerEnter = (student: PickerStudent) => {
    if (!dragSelecting.current) return;
    setSelectedStudentIds((current) => new Set([...current, student.id]));
  };

  const handleSubmit = async () => {
    if ((!mappingToEdit && !classSelections.length) || !date || !startTime || !endTime) { setError('Choose at least one student, date, start time, and end time.'); return; }
    if (!exam?.id) return;
    try {
      if (mappingToEdit?.id) await updateExamMapping(mappingToEdit.id, { date, startTime, endTime, hall, graceMinutes, confirmOverlap: overlapPending });
      else await addExamMapping({ examId: exam.id, classId: classSelections[0].classId, classSelections, date, startTime, endTime, hall, graceMinutes, status: 'Scheduled', confirmOverlap: overlapPending });
      onOpenChange(false);
    } catch (caught) { const apiError = caught as ApiErrorWithRows; if (apiError.code === 'SCHEDULE_OVERLAP') { setOverlapPending(true); setError('This class already has an exam during this time. Review the warning, then click Confirm Overlap & Save to continue anyway.'); } }
  };

  return <>
    <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="sm:max-w-[560px]">
      <DialogHeader><DialogTitle>{mappingToEdit ? 'Edit Exam Mapping' : 'Map Exam'}</DialogTitle><DialogDescription>{exam ? `Schedule “${exam.title}” and choose the students who can take it.` : 'Schedule the exam and choose students.'}</DialogDescription></DialogHeader>
      <div className="space-y-5 mt-2">
        {!mappingToEdit && <div className="rounded-lg border p-4"><div className="flex items-center justify-between gap-4"><div><p className="font-medium">Selected students</p><p className="text-sm text-muted-foreground">{selectedStudentCount} students from {selectedClassCount} class{selectedClassCount === 1 ? '' : 'es'}</p></div><Button type="button" onClick={() => setPickerOpen(true)}><Users className="mr-2 h-4 w-4" />Choose students</Button></div>{selectedClasses.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{selectedClasses.map((item) => <span key={item.id} className="rounded-full bg-muted px-2 py-1 text-xs">{item.name}</span>)}</div>}</div>}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4"><div className="space-y-2"><Label htmlFor="mapping-date">Date *</Label><Input id="mapping-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div><div className="space-y-2"><Label htmlFor="mapping-start">Start Time *</Label><Input id="mapping-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} /></div><div className="space-y-2"><Label htmlFor="mapping-end">End Time *</Label><Input id="mapping-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} /></div></div>
        <div className="space-y-2"><Label htmlFor="mapping-hall">Hall / Venue</Label><Input id="mapping-hall" value={hall} onChange={(e) => setHall(e.target.value)} placeholder="e.g., Virtual, Hall A" /></div>
        <div className="space-y-2"><Label htmlFor="grace-minutes">Grace Time (Minutes)</Label><Input id="grace-minutes" type="number" min="0" value={graceMinutes} onChange={(e) => setGraceMinutes(Math.max(0, Number(e.target.value) || 0))} /></div>
        {error && <p className="text-red-500 text-xs">{error}</p>}
      </div>
      <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>Cancel</Button><Button type="button" onClick={handleSubmit} disabled={isLoading} className="bg-blue-600 hover:bg-blue-700 text-white">{isLoading ? 'Saving...' : overlapPending ? 'Confirm Overlap & Save' : 'Save Mapping'}</Button></DialogFooter>
    </DialogContent></Dialog>

    <Dialog open={pickerOpen} onOpenChange={setPickerOpen}><DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] overflow-x-hidden overflow-y-auto sm:max-w-3xl">
      <DialogHeader><DialogTitle>Select students by class</DialogTitle><DialogDescription>Add a class from any school or department. Only students who have not started this exam are listed, so you can schedule absentees without making a correction copy.</DialogDescription></DialogHeader>
      <div className="space-y-4 rounded-lg border p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 rounded-md bg-muted/40 p-3"><Label>1. Batch</Label><Select value={batchId} onValueChange={(id) => { if (id) void chooseBatch(id); }}><SelectTrigger className="w-full bg-background"><SelectValue placeholder="Choose batch">{(value: string | null) => batches.find((item) => item.id === value)?.name ?? 'Choose batch'}</SelectValue></SelectTrigger><SelectContent className="min-w-[18rem]">{batches.map((item) => <SelectItem key={item.id} value={item.id!}>{item.name}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2 rounded-md bg-muted/40 p-3"><Label>2. School</Label><Select value={schoolId} onValueChange={(id) => { if (id) void chooseSchool(id); }}><SelectTrigger className="w-full bg-background"><SelectValue placeholder="Choose school">{(value: string | null) => schools.find((item) => item.id === value)?.name ?? 'Choose school'}</SelectValue></SelectTrigger><SelectContent className="min-w-[18rem]">{schools.map((item) => <SelectItem key={item.id} value={item.id!}>{item.name}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2 rounded-md bg-muted/40 p-3 sm:col-span-2"><Label>3. Department</Label><Select value={departmentId} onValueChange={(id) => { if (id) void chooseDepartment(id); }} disabled={!schoolId}><SelectTrigger className="w-full bg-background"><SelectValue placeholder="Choose department">{(value: string | null) => departments.find((item) => item.id === value)?.name ?? 'Choose department'}</SelectValue></SelectTrigger><SelectContent className="min-w-[18rem]">{departments.map((item) => <SelectItem key={item.id} value={item.id!}>{item.name}</SelectItem>)}</SelectContent></Select></div>
        </div>
        {departmentId && <div className="space-y-3"><Label>4. Add classes</Label><p className="text-xs text-muted-foreground">Classes are grouped by academic year. Choose a class card to add it, then switch the hierarchy above to add another class if required.</p>{classesByYear.map((group) => <section key={group.year} className="rounded-lg border bg-muted/20 p-3"><p className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-100">{group.label}</p><div className="grid gap-2 sm:grid-cols-2">{group.classes.map((item) => { const alreadyAdded = selectedClasses.some((selected) => selected.id === item.id); return <button key={item.id} type="button" onClick={() => void addClass(item.id!)} disabled={alreadyAdded} className="flex min-w-0 items-center justify-between rounded-md border bg-background p-3 text-left transition-colors hover:border-blue-500 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-blue-950/30"><span className="truncate font-medium">{item.name}</span><span className="ml-3 shrink-0 text-xs text-blue-600">{alreadyAdded ? 'Added' : 'Add'}</span></button>; })}</div></section>)}</div>}
      </div>
      <div className="space-y-4">{selectedClasses.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Add a class above. You can change school or department and add as many classes as needed.</p> : <>
        <div className="grid gap-3 rounded-lg border border-blue-200 bg-blue-50/40 p-3 dark:border-blue-900 dark:bg-blue-950/10 sm:grid-cols-[minmax(0,1fr)_12rem_auto]">
          <div className="space-y-1.5"><Label htmlFor="mapping-student-search" className="font-semibold text-blue-900 dark:text-blue-100">Search selected students</Label><Input id="mapping-student-search" value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)} placeholder="Name or register number" className="bg-background" /></div>
          <Select value={studentClassFilter} onValueChange={(id) => setStudentClassFilter(id || 'all')}><SelectTrigger className="w-full"><SelectValue>{(value: string | null) => value === 'all' || !value ? 'All selected classes' : selectedClasses.find((item) => item.id === value)?.name ?? 'All selected classes'}</SelectValue></SelectTrigger><SelectContent className="min-w-[18rem]"><SelectItem value="all">All selected classes</SelectItem>{selectedClasses.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>
          <div className="flex items-center gap-2"><Button type="button" variant="outline" size="sm" onClick={() => setVisibleStudents(true)}>Select visible</Button><Button type="button" variant="outline" size="sm" onClick={() => setVisibleStudents(false)}>Clear</Button></div>
        </div>
        <p className="text-xs text-muted-foreground">Click adds a student and keeps earlier selections, even after searching. Ctrl/Cmd-click removes or re-adds a student. Shift-click selects a range. Drag across rows to select multiple students.</p>
        {visibleClassSections.length === 0 ? <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No students match this search or class filter.</p> : visibleClassSections.map((selectedClass) => <section key={selectedClass.id} className="rounded-lg border"><div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3"><div><p className="font-semibold">{selectedClass.name}</p><p className="text-xs text-muted-foreground">{selectedClass.schoolName} · {selectedClass.departmentName} · {selectedClass.students.filter((student) => selectedStudentIds.has(student.id)).length}/{selectedClass.students.length} visible selected</p></div><div className="flex items-center gap-2"><Button type="button" variant="ghost" size="sm" onClick={() => setClassStudents(selectedClass, true)}>Select all</Button><Button type="button" variant="ghost" size="sm" onClick={() => setClassStudents(selectedClass, false)}>Clear</Button><Button type="button" variant="ghost" size="icon" onClick={() => removeClass(selectedClass.id)} aria-label={`Remove ${selectedClass.name}`}><Trash2 className="h-4 w-4 text-red-500" /></Button></div></div><div className="max-h-48 overflow-y-auto"><table className="w-full text-sm"><thead className="sticky top-0 bg-muted text-left"><tr><th className="w-10 p-2" /><th className="p-2">Student</th><th className="p-2">Register No.</th></tr></thead><tbody>{selectedClass.students.map((student) => <tr key={student.id} onPointerDown={(event) => handleStudentPointerDown(event, student, selectedClass)} onPointerEnter={() => handleStudentPointerEnter(student)} className={`cursor-pointer border-t select-none ${selectedStudentIds.has(student.id) ? 'bg-blue-50 dark:bg-blue-950/30' : 'hover:bg-muted/60'}`}><td className="p-2"><input type="checkbox" tabIndex={-1} checked={selectedStudentIds.has(student.id)} readOnly /></td><td className="p-2">{student.name}</td><td className="p-2">{student.registerNumber}</td></tr>)}</tbody></table></div></section>)}</>}</div>
      <DialogFooter><span className="mr-auto text-sm text-muted-foreground">{selectedStudentCount} students selected</span><Button type="button" onClick={() => setPickerOpen(false)}>Done</Button></DialogFooter>
    </DialogContent></Dialog>
  </>;
}
