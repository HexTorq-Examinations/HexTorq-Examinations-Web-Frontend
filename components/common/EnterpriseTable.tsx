'use client';

import { Input, Table } from 'antd';
import type { TableColumnsType, TableProps } from 'antd';
import { Search, X } from 'lucide-react';
import type { ReactNode } from 'react';

interface EnterpriseTableProps<T extends object> {
  columns: TableColumnsType<T>;
  dataSource: T[];
  rowKey: string | ((record: T) => string);
  loading?: boolean;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filters?: ReactNode;
  actions?: ReactNode;
  emptyText?: string;
  scrollX?: number | string;
  pagination?: false | TableProps<T>['pagination'];
  expandable?: TableProps<T>['expandable'];
  onChange?: TableProps<T>['onChange'];
}

export function EnterpriseTable<T extends object>({
  columns,
  dataSource,
  rowKey,
  loading = false,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search records...',
  filters,
  actions,
  emptyText = 'No records found',
  scrollX = 'max-content',
  pagination,
  expandable,
  onChange,
}: EnterpriseTableProps<T>) {
  const tablePagination = pagination === false
    ? false
    : {
      pageSize: 10,
      showSizeChanger: true,
      pageSizeOptions: ['10', '20', '50', '100'],
      showQuickJumper: true,
      showTotal: (total: number, range: [number, number]) => `${range[0]}–${range[1]} of ${total} records`,
      hideOnSinglePage: false,
      ...(pagination || {}),
    };

  return (
    <div className="enterprise-table">
      {(onSearchChange || filters || actions) && (
        <div className="enterprise-table__toolbar">
          {onSearchChange && (
            <Input
              allowClear={{ clearIcon: <X className="size-3.5" /> }}
              className="enterprise-table__search"
              prefix={<Search className="size-4 text-slate-400" />}
              placeholder={searchPlaceholder}
              value={searchValue}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          )}
          {filters && <div className="enterprise-table__filters">{filters}</div>}
          {actions && <div className="enterprise-table__actions">{actions}</div>}
        </div>
      )}
      <Table<T>
        columns={columns}
        dataSource={dataSource}
        rowKey={rowKey}
        loading={loading}
        pagination={tablePagination}
        expandable={expandable}
        onChange={onChange}
        scroll={{ x: scrollX }}
        size="middle"
        showSorterTooltip={{ target: 'sorter-icon' }}
        locale={{ emptyText }}
      />
    </div>
  );
}
