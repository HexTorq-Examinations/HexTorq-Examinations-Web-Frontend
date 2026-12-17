'use client';

import { use } from 'react';
import { ClassWorkspace } from '@/components/admin-views/ClassWorkspace';

export default function ClassExamsPage({ params }: { params: Promise<{ classId: string }> }) {
  const { classId } = use(params);
  return <ClassWorkspace classId={classId} activeTab="exams" />;
}
