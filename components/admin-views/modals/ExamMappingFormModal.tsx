import React, { useEffect, useState } from 'react';
import { useAdminStore } from '@/store/adminStore';
import { useAcademicStore } from '@/store/academicStore';
import { Exam, ExamMapping } from '@/types/admin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ApiErrorWithRows } from '@/lib/api';
import { api } from '@/lib/api';

interface ExamMappingFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exam: Exam | null;
  mappingToEdit?: ExamMapping | null;
}

export function ExamMappingFormModal({ open, onOpenChange, exam, mappingToEdit }: ExamMappingFormModalProps) {
  const { addExamMapping, updateExamMapping, isLoading } = useAdminStore();
  const { selectedBatchId, schools, departments, classes, fetchSchools, fetchDepartments, fetchClasses } = useAcademicStore();

  const [schoolId, setSchoolId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [classIds, setClassIds] = useState<string[]>([]);
  const [students, setStudents] = useState<{ id: string; name: string; registerNumber: string; classId: string; className: string }[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [hall, setHall] = useState('Virtual');
  const [graceMinutes, setGraceMinutes] = useState(0);
  const [error, setError] = useState('');
  const [overlapPending, setOverlapPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      setError('');
      setOverlapPending(false);
      if (mappingToEdit) {
      setDate(mappingToEdit.date.slice(0, 10));
      setStartTime(mappingToEdit.startTime);
      setEndTime(mappingToEdit.endTime);
      setHall(mappingToEdit.hall);
      setGraceMinutes(mappingToEdit.graceMinutes || 0);
      } else {
      setSchoolId('');
      setDepartmentId('');
      setClassIds([]);
      setStudents([]);
      setSelectedStudentIds(new Set());
      setDate('');
      setStartTime('');
      setEndTime('');
      setHall('Virtual');
      setGraceMinutes(0);
      }
      if (selectedBatchId) fetchSchools(selectedBatchId);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, mappingToEdit, selectedBatchId, fetchSchools]);

  const handleSchoolChange = (id: string | null) => {
    if (!id) return;
    setSchoolId(id);
    setDepartmentId('');
    fetchDepartments(id);
  };

  const handleDepartmentChange = (id: string | null) => {
    if (!id) return;
    setDepartmentId(id);
    setClassIds([]);
    fetchClasses(id);
  };

  useEffect(() => {
    if (!classIds.length) {
      const timer = window.setTimeout(() => { setStudents([]); setSelectedStudentIds(new Set()); }, 0);
      return () => window.clearTimeout(timer);
    }
    let cancelled = false;
    const loadStudents = async () => {
      const responses = await Promise.all(classIds.map((selectedClassId) => api.get('/students', { params: { classId: selectedClassId } })));
      if (cancelled) return;
      const rows = responses.flatMap((response, index) => response.data.map((student: { id: string; name: string; registerNumber: string; classId: string }) => ({ ...student, className: classes.find((item) => item.id === classIds[index])?.name || 'Class' })));
      setStudents(rows);
      setSelectedStudentIds(new Set(rows.map((student) => student.id)));
    };
    loadStudents();
    return () => { cancelled = true; };
  }, [classIds, classes]);

  const toggleStudent = (id: string) => setSelectedStudentIds((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const handleSubmit = async () => {
    if ((!mappingToEdit && (!classIds.length || !selectedStudentIds.size)) || !date || !startTime || !endTime) {
      setError('Select at least one student, date, start time, and end time.');
      return;
    }
    if (!exam?.id) return;

    try {
      if (mappingToEdit?.id) {
        await updateExamMapping(mappingToEdit.id, { date, startTime, endTime, hall, graceMinutes, confirmOverlap: overlapPending });
      } else {
        const classSelections = classIds.map((selectedClassId) => ({ classId: selectedClassId, studentIds: students.filter((student) => student.classId === selectedClassId && selectedStudentIds.has(student.id)).map((student) => student.id) })).filter((selection) => selection.studentIds.length);
        await addExamMapping({ examId: exam.id, classId: classSelections[0].classId, classSelections, date, startTime, endTime, hall, graceMinutes, status: 'Scheduled', confirmOverlap: overlapPending });
      }
      onOpenChange(false);
    } catch (caught) {
      const apiError = caught as ApiErrorWithRows;
      if (apiError.code === 'SCHEDULE_OVERLAP') {
        setOverlapPending(true);
        setError('This class already has an exam during this time. Review the warning, then click Confirm Overlap & Save to continue anyway.');
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[650px]">
        <DialogHeader>
          <DialogTitle>{mappingToEdit ? 'Edit Exam Mapping' : 'Map Exam to Class'}</DialogTitle>
          <DialogDescription>
            {exam ? `Schedule "${exam.title}" for a class.` : 'Select the class and schedule.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {!mappingToEdit && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>School *</Label>
                <Select value={schoolId} onValueChange={handleSchoolChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select school">
                      {(value: string | null) => schools.find((s) => s.id === value)?.name ?? 'Select school'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {schools.map((s) => <SelectItem key={s.id} value={s.id!}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Department *</Label>
                  <Select value={departmentId} onValueChange={handleDepartmentChange} disabled={!schoolId}>
                    <SelectTrigger className="w-full truncate">
                      <SelectValue placeholder="Select department">
                        {(value: string | null) => departments.find((d) => d.id === value)?.name ?? 'Select department'}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {departments.map((d) => <SelectItem key={d.id} value={d.id!}>{d.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Classes *</Label>
                  <div className="max-h-36 space-y-2 overflow-y-auto rounded-md border p-3">
                    {classes.map((c) => <label key={c.id} className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={classIds.includes(c.id!)} onChange={() => setClassIds((current) => current.includes(c.id!) ? current.filter((id) => id !== c.id) : [...current, c.id!])} />{c.name}</label>)}
                  </div>
                </div>
              </div>
              {classIds.length > 0 && <div className="space-y-2"><div className="flex items-center justify-between"><Label>Students ({selectedStudentIds.size} selected)</Label><div className="flex gap-2 text-xs"><button type="button" className="text-blue-600" onClick={() => setSelectedStudentIds(new Set(students.map((student) => student.id)))}>Select all</button><button type="button" className="text-slate-500" onClick={() => setSelectedStudentIds(new Set())}>Clear</button></div></div><div className="max-h-56 overflow-y-auto rounded-md border"><table className="w-full text-sm"><thead className="sticky top-0 bg-muted text-left"><tr><th className="w-10 p-2" /><th className="p-2">Student</th><th className="p-2">Register No.</th><th className="p-2">Class</th></tr></thead><tbody>{students.map((student) => <tr key={student.id} className="border-t"><td className="p-2"><input type="checkbox" checked={selectedStudentIds.has(student.id)} onChange={() => toggleStudent(student.id)} /></td><td className="p-2">{student.name}</td><td className="p-2">{student.registerNumber}</td><td className="p-2">{student.className}</td></tr>)}</tbody></table></div></div>}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="mapping-date">Date *</Label>
              <Input id="mapping-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mapping-start">Start Time *</Label>
              <Input id="mapping-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mapping-end">End Time *</Label>
              <Input id="mapping-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="mapping-hall">Hall / Venue</Label>
            <Input id="mapping-hall" value={hall} onChange={(e) => setHall(e.target.value)} placeholder="e.g., Virtual, Hall A" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="grace-minutes">Grace Time (Minutes)</Label>
            <Input id="grace-minutes" type="number" min="0" value={graceMinutes} onChange={(e) => setGraceMinutes(Math.max(0, Number(e.target.value) || 0))} />
          </div>

          {error && <p className="text-red-500 text-xs">{error}</p>}
        </div>

        <DialogFooter className="mt-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={isLoading} className="bg-blue-600 hover:bg-blue-700 text-white">
            {isLoading ? 'Saving...' : overlapPending ? 'Confirm Overlap & Save' : 'Save Mapping'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
