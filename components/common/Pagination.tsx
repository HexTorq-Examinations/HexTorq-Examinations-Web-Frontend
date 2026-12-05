import { Pagination as AntPagination } from 'antd';

interface PaginationProps {
  currentPage: number;
  totalRecords: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ currentPage, totalRecords, pageSize, onPageChange }: PaginationProps) {
  if (totalRecords === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 dark:border-slate-800">
      <p className="text-sm text-slate-600 dark:text-slate-300">Showing <span className="font-medium">{(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, totalRecords)}</span> of <span className="font-medium">{totalRecords}</span> records</p>
      <AntPagination
        current={currentPage}
        pageSize={pageSize}
        total={totalRecords}
        showLessItems
        showQuickJumper
        showSizeChanger={false}
        onChange={onPageChange}
      />
    </div>
  );
}
