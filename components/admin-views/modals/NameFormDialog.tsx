import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';

interface NameFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  label: string;
  initialValue?: string;
  initialYearOfStudy?: number | null;
  initialDegreeLevel?: 'UG' | 'PG';
  requireYearOfStudy?: boolean;
  requireDegreeLevel?: boolean;
  isLoading?: boolean;
  onSubmit: (name: string, yearOfStudy?: number, degreeLevel?: 'UG' | 'PG') => Promise<void>;
}

export function NameFormDialog({ open, onOpenChange, title, description, label, initialValue, initialYearOfStudy, initialDegreeLevel = 'UG', requireYearOfStudy = false, requireDegreeLevel = false, isLoading, onSubmit }: NameFormDialogProps) {
  const [name, setName] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('');
  const [degreeLevel, setDegreeLevel] = useState<'UG' | 'PG'>('UG');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => {
      setName(initialValue || '');
      setYearOfStudy(initialYearOfStudy ? String(initialYearOfStudy) : '');
      setDegreeLevel(initialDegreeLevel);
      setError('');
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [open, initialValue, initialYearOfStudy, initialDegreeLevel]);

  const handleSubmit = async () => {
    if (!name.trim()) {
      setError(`${label} is required`);
      return;
    }
    const year = Number(yearOfStudy);
    if (requireYearOfStudy && (!Number.isInteger(year) || year < 1 || year > 5)) {
      setError('Select a year of study');
      return;
    }
    await onSubmit(name.trim(), requireYearOfStudy ? year : undefined, requireDegreeLevel ? degreeLevel : undefined);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 mt-2">
          <Label htmlFor="name-form-input">{label} *</Label>
          <Input
            id="name-form-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
            placeholder={`e.g., ${label}`}
            autoFocus
          />
          {requireYearOfStudy && <><Label htmlFor="year-of-study">Year of Study *</Label><select id="year-of-study" value={yearOfStudy} onChange={(event) => setYearOfStudy(event.target.value)} className="h-9 w-full rounded-md border border-slate-200 bg-background px-3 text-sm dark:border-slate-700"><option value="">Select year</option>{[1, 2, 3, 4, 5].map((year) => <option key={year} value={year}>Year {year}</option>)}</select></>}
          {requireDegreeLevel && <><Label htmlFor="degree-level">Academic Level *</Label><select id="degree-level" value={degreeLevel} onChange={(event) => setDegreeLevel(event.target.value as 'UG' | 'PG')} className="h-9 w-full rounded-md border border-slate-200 bg-background px-3 text-sm dark:border-slate-700"><option value="UG">UG</option><option value="PG">PG</option></select></>}
          {error && <p className="text-red-500 text-xs">{error}</p>}
        </div>
        <DialogFooter className="mt-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={isLoading} className="bg-blue-600 hover:bg-blue-700 text-white">
            {isLoading ? 'Saving...' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
