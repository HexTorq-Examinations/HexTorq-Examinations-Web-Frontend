'use client';

import { useDeferredValue, useEffect, useState } from 'react';
import type { TableColumnsType } from 'antd';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Building2, Users, CheckCircle2, Plus, MoreVertical, Edit, Trash2, Globe, Mail } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

import { useSuperAdminStore, Organization } from '@/store/superAdminStore';
import { ExportMenu } from '@/components/common/ExportMenu';
import { EnterpriseTable } from '@/components/common/EnterpriseTable';

const ORG_EXPORT_COLUMNS = ['Name', 'Code', 'Domain', 'Admin Email', 'Status', 'Plan', 'Timezone', 'Admins', 'Students'];

export default function OrganizationsPage() {
  const { organizations, organizationsMeta, fetchOrganizations, addOrganization, updateOrganization, deleteOrganization, isLoading } = useSuperAdminStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', adminEmail: '', domain: '', timezone: 'Asia/Kolkata' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [sortBy, setSortBy] = useState('name');
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    fetchOrganizations({ page, pageSize, search: deferredSearch || undefined, sortBy, order });
  }, [deferredSearch, fetchOrganizations, order, page, pageSize, sortBy]);

  const stats = [
    { title: 'Total Organizations', value: organizationsMeta.total.toString(), icon: Building2, color: 'text-blue-600', bg: 'bg-blue-100' },
    { title: 'Active', value: organizations.filter(o => o.status === 'Active').length.toString(), icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-100' },
    { title: 'Total Admins', value: organizations.reduce((sum, org) => sum + (org.adminCount || 0), 0).toString(), icon: Users, color: 'text-purple-600', bg: 'bg-purple-100' },
    { title: 'Total Students', value: organizations.reduce((s, o) => s + (o.studentsCount || 0), 0).toLocaleString(), icon: Users, color: 'text-amber-600', bg: 'bg-amber-100' },
  ];

  const handleAdd = async () => {
    if (!form.name || !form.code || !form.adminEmail) {
      toast.error('Please fill in all required fields');
      return;
    }
    await addOrganization({ ...form, plan: 'Basic', status: 'Active' });
    setForm({ name: '', code: '', adminEmail: '', domain: '', timezone: 'Asia/Kolkata' });
    setModalOpen(false);
  };

  const handleDelete = async (id: string) => {
    await deleteOrganization(id);
  };

  const handleToggleStatus = async (org: Organization) => {
    await updateOrganization(org.id, { status: org.status === 'Active' ? 'Inactive' : 'Active' });
  };

  const columns: TableColumnsType<Organization> = [
    {
      title: 'Organization', dataIndex: 'name', key: 'name', sorter: true, width: 280,
      render: (_, org) => <div className="flex items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-900/30"><Building2 className="h-5 w-5 text-blue-600" /></div><div><p className="font-semibold">{org.name}</p><p className="flex items-center gap-1 text-xs text-slate-500"><Globe className="h-3 w-3" />{org.domain}</p></div></div>,
    },
    { title: 'Code', dataIndex: 'code', key: 'code', sorter: true, width: 120, render: (code) => <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs dark:bg-slate-800">{code}</span> },
    { title: 'Contact', dataIndex: 'adminEmail', key: 'adminEmail', width: 220, render: (email) => <span className="flex items-center gap-1 text-xs text-slate-500"><Mail className="h-3 w-3" />{email}</span> },
    { title: 'Admins', dataIndex: 'adminCount', key: 'adminCount', width: 90, align: 'center', render: (count) => count ?? 0 },
    { title: 'Students', dataIndex: 'studentsCount', key: 'studentsCount', width: 110, align: 'center', render: (count) => (count || 0).toLocaleString() },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 120, sorter: true, render: (status) => <Badge variant="outline" className={status === 'Active' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-700 border-slate-200'}>{status}</Badge> },
    { title: 'Timezone', dataIndex: 'timezone', key: 'timezone', width: 150, sorter: true, render: (timezone) => <span className="font-mono text-xs">{timezone}</span> },
    {
      title: 'Actions', key: 'actions', fixed: 'right', width: 90, align: 'right',
      render: (_, org) => <DropdownMenu><DropdownMenuTrigger className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"><MoreVertical className="h-4 w-4" /></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onClick={() => handleToggleStatus(org)} className="cursor-pointer"><CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600" />{org.status === 'Active' ? 'Deactivate' : 'Activate'}</DropdownMenuItem><DropdownMenuItem className="cursor-pointer"><Edit className="mr-2 h-4 w-4 text-blue-600" />Edit</DropdownMenuItem><DropdownMenuItem onClick={() => handleDelete(org.id)} className="cursor-pointer text-red-600"><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem></DropdownMenuContent></DropdownMenu>,
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Organizations"
        description="Manage institutions and organizations registered on the platform."
        breadcrumbs={[
          { label: 'Super Admin', href: '/super-admin/dashboard' },
          { label: 'Organizations' }
        ]}
        showSearch={false}
        actions={
          <div className="flex items-center gap-2">
            <ExportMenu
              exportKey="organizations"
              endpoint="/organizations/export"
              columns={ORG_EXPORT_COLUMNS}
              filename="organizations"
              disabled={organizations.length === 0}
            />
            <Button onClick={() => setModalOpen(true)} className="bg-blue-600 hover:bg-blue-700 text-white">
              <Plus className="mr-2 h-4 w-4" /> Add Organization
            </Button>
          </div>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        {stats.map((s, i) => (
          <Card key={i} className="hover:shadow-md transition-shadow border-slate-200 dark:border-slate-800">
            <CardContent className="p-6 flex items-center gap-4">
              <div className={`p-4 rounded-xl ${s.bg} dark:bg-opacity-20`}>
                <s.icon className={`w-8 h-8 ${s.color}`} />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{s.title}</p>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{s.value}</h3>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Table */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          <EnterpriseTable
            columns={columns}
            dataSource={organizations}
            rowKey="id"
            loading={isLoading}
            searchValue={search}
            onSearchChange={(value) => { setSearch(value); setPage(1); }}
            searchPlaceholder="Search organizations by name, code, or domain..."
            actions={<ExportMenu exportKey="organizations" endpoint="/organizations/export" columns={ORG_EXPORT_COLUMNS} filename="organizations" disabled={!organizationsMeta.total} />}
            pagination={{ current: page, pageSize, total: organizationsMeta.total, onChange: (next, size) => { setPage(next); setPageSize(size); }, onShowSizeChange: (_, size) => { setPage(1); setPageSize(size); } }}
            onChange={(_, __, sorter) => { const active = Array.isArray(sorter) ? sorter[0] : sorter; const field = active?.columnKey ?? active?.field; if (field) { setSortBy(String(field)); setOrder(active.order === 'ascend' ? 'asc' : 'desc'); setPage(1); } }}
          />
        </CardContent>
      </Card>

      {/* Add Organization Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Organization</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Organization Name *</Label>
              <Input placeholder="e.g. NorthState University" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Organization Code *</Label>
              <Input placeholder="e.g. NSU-001" value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Admin Email *</Label>
              <Input type="email" placeholder="admin@org.edu" value={form.adminEmail} onChange={e => setForm(f => ({ ...f, adminEmail: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Website Domain</Label>
                <Input placeholder="org.edu" value={form.domain} onChange={e => setForm(f => ({ ...f, domain: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>IANA Timezone *</Label>
              <Input placeholder="Asia/Kolkata" value={form.timezone} onChange={e => setForm(f => ({ ...f, timezone: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleAdd} className="bg-blue-600 hover:bg-blue-700 text-white">Add Organization</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
