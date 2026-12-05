'use client';

import { useDeferredValue, useEffect, useState } from 'react';
import type { TableColumnsType } from 'antd';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Users, UserPlus, UserCheck, Clock, MoreVertical, Edit, Trash2, Plus, Loader2 } from 'lucide-react';
import { ExportMenu } from '@/components/common/ExportMenu';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

import { useSuperAdminStore, AdminUser } from '@/store/superAdminStore';
import { EnterpriseTable } from '@/components/common/EnterpriseTable';

const ADMIN_EXPORT_COLUMNS = ['Name', 'Employee ID', 'Email', 'Phone', 'Role', 'Organization', 'Status', 'Last Login'];

export default function AdminsPage() {
  const { admins, adminsMeta, fetchAdmins, addAdmin, updateAdmin, deleteAdmin, organizations, fetchOrganizations, addOrganization, isLoading } = useSuperAdminStore();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1); const [pageSize, setPageSize] = useState(20); const [sortBy, setSortBy] = useState('name'); const [order, setOrder] = useState<'asc' | 'desc'>('asc'); const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    fetchOrganizations();
  }, [fetchOrganizations]);
  useEffect(() => { fetchAdmins({ page, pageSize, search: deferredSearch || undefined, sortBy, order }); }, [deferredSearch, fetchAdmins, order, page, pageSize, sortBy]);
  const [addOpen, setAddOpen] = useState(false);
  const [editAdmin, setEditAdmin] = useState<AdminUser | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', employeeId: '', role: 'Admin' as 'Admin' | 'Super Admin', organizationId: '' });
  const [addOrgOpen, setAddOrgOpen] = useState(false);
  const [orgForm, setOrgForm] = useState({ name: '', code: '', adminEmail: '', domain: '' });

  const stats = [
    { title: 'Total Admins', value: adminsMeta.total.toString(), icon: Users, color: 'text-purple-600', bg: 'bg-purple-100' },
    { title: 'Active Admins', value: admins.filter(a => a.status === 'Active').length.toString(), icon: UserCheck, color: 'text-emerald-600', bg: 'bg-emerald-100' },
    { title: 'New This Month', value: '2', icon: UserPlus, color: 'text-blue-600', bg: 'bg-blue-100' },
    { title: 'Avg. Daily Logins', value: '8.5', icon: Clock, color: 'text-amber-600', bg: 'bg-amber-100' },
  ];

  const openAdd = () => {
    setForm({ name: '', email: '', phone: '', employeeId: '', role: 'Admin', organizationId: '' });
    setEditAdmin(null);
    setAddOpen(true);
  };

  const openEdit = (admin: AdminUser) => {
    setForm({
      name: admin.name,
      email: admin.email,
      phone: admin.phone,
      employeeId: admin.employeeId,
      role: admin.role,
      organizationId: admin.organizationId || '',
    });
    setEditAdmin(admin);
    setAddOpen(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.email) { toast.error('Name and email are required'); return; }
    if (form.role === 'Admin' && !form.organizationId) { toast.error('Please select an organization for this Admin'); return; }

    try {
      if (editAdmin) {
        await updateAdmin(editAdmin.id, form);
      } else {
        await addAdmin({
          ...form,
          employeeId: form.employeeId || `EMP-${Math.floor(Math.random() * 1000)}`,
          status: 'Active'
        });
      }
      setAddOpen(false);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'An error occurred. Please try again.'));
    }
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    await deleteAdmin(deleteId);
    setDeleteId(null);
  };

  const handleAddOrg = async () => {
    if (!orgForm.name || !orgForm.code || !orgForm.adminEmail) {
      toast.error('Please fill in all required fields');
      return;
    }
    try {
      await addOrganization({ ...orgForm, timezone: 'Asia/Kolkata', plan: 'Basic', status: 'Active' });
      setOrgForm({ name: '', code: '', adminEmail: '', domain: '' });
      setAddOrgOpen(false);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'An error occurred while creating the organization.'));
    }
  };

  const handleToggleStatus = async (admin: AdminUser) => {
    await updateAdmin(admin.id, { status: admin.status === 'Active' ? 'Inactive' : 'Active' });
  };

  const columns: TableColumnsType<AdminUser> = [
    { title: 'Admin Name', dataIndex: 'name', key: 'name', sorter: true, render: (name) => <span className="font-semibold">{name}</span> },
    { title: 'Employee ID', dataIndex: 'employeeId', key: 'employeeId', sorter: true, render: (value) => <span className="font-mono text-xs">{value}</span> },
    { title: 'Contact', key: 'email', sorter: true, render: (_, admin) => <div className="flex flex-col"><span>{admin.email}</span><span className="text-xs text-slate-500">{admin.phone}</span></div> },
    { title: 'Role', dataIndex: 'role', key: 'role', sorter: true, render: (role) => <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950 dark:text-purple-400">{role}</Badge> },
    { title: 'Organization', dataIndex: 'organizationName', key: 'organizationName', render: (value) => value || '—' },
    { title: 'Status', dataIndex: 'status', key: 'status', sorter: true, render: (status) => <Badge variant="outline" className={status === 'Active' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-700 border-slate-200'}>{status}</Badge> },
    { title: 'Last Login', dataIndex: 'lastLogin', key: 'lastLogin', sorter: true },
    { title: 'Actions', key: 'actions', fixed: 'right', align: 'right', render: (_, admin) => <DropdownMenu><DropdownMenuTrigger className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"><MoreVertical className="h-4 w-4" /></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onClick={() => openEdit(admin)} className="cursor-pointer"><Edit className="mr-2 h-4 w-4 text-blue-600" />Edit</DropdownMenuItem><DropdownMenuItem onClick={() => handleToggleStatus(admin)} className="cursor-pointer"><UserCheck className="mr-2 h-4 w-4 text-emerald-600" />{admin.status === 'Active' ? 'Deactivate' : 'Activate'}</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem onClick={() => setDeleteId(admin.id)} className="cursor-pointer text-red-600"><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem></DropdownMenuContent></DropdownMenu> },
  ];

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Admin Management"
        description="Manage system administrators and their permissions."
        breadcrumbs={[
          { label: 'Super Admin', href: '/super-admin/dashboard' },
          { label: 'Admins' }
        ]}
        showSearch={false}
        actions={
          <Button onClick={openAdd} className="bg-purple-600 hover:bg-purple-700 text-white">
            <Plus className="mr-2 h-4 w-4" /> Add Admin
          </Button>
        }
      />

      {/* Metrics */}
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
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
        <CardContent className="p-0">
          <EnterpriseTable columns={columns} dataSource={admins} rowKey="id" loading={isLoading} searchValue={search} onSearchChange={(value) => { setSearch(value); setPage(1); }} searchPlaceholder="Search admins by name, email, or ID..." actions={<ExportMenu exportKey="admins" endpoint="/admins/export" columns={ADMIN_EXPORT_COLUMNS} filename="admins" disabled={!adminsMeta.total} />} pagination={{ current: page, pageSize, total: adminsMeta.total, onChange: (next, size) => { setPage(next); setPageSize(size); }, onShowSizeChange: (_, size) => { setPage(1); setPageSize(size); } }} onChange={(_, __, sorter) => { const active = Array.isArray(sorter) ? sorter[0] : sorter; const field = active?.columnKey ?? active?.field; if (field) { setSortBy(String(field)); setOrder(active.order === 'ascend' ? 'asc' : 'desc'); setPage(1); } }} />
        </CardContent>
      </Card>

      {/* Add/Edit Admin Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editAdmin ? 'Edit Admin' : 'Add New Admin'}</DialogTitle>
            <DialogDescription>Fill in the admin details below.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Full Name *</Label>
              <Input placeholder="e.g. Alice Smith" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Email Address *</Label>
              <Input type="email" placeholder="admin@exam.edu" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input placeholder="+1 555-0000" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Employee ID</Label>
                <Input placeholder="EMP-001" value={form.employeeId} onChange={e => setForm(f => ({ ...f, employeeId: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Role *</Label>
              <Select value={form.role} onValueChange={(val) => setForm(f => ({ ...f, role: (val || 'Admin') as 'Admin' | 'Super Admin' }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Admin">Admin</SelectItem>
                  <SelectItem value="Super Admin">Super Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.role === 'Admin' && (
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label>Organization *</Label>
                  <Button variant="link" className="h-auto p-0 text-xs text-purple-600" onClick={() => setAddOrgOpen(true)}>+ Create New</Button>
                </div>
                <Select value={form.organizationId} onValueChange={(val) => setForm(f => ({ ...f, organizationId: val || '' }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select an organization">
                      {form.organizationId ? organizations.find(o => o.id === form.organizationId)?.name : 'Select an organization'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {organizations.map((org) => (
                      <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {organizations.length === 0 && (
                  <p className="text-xs text-amber-600">No organizations yet — create one first.</p>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)} disabled={isLoading}>Cancel</Button>
            <Button onClick={handleSave} disabled={isLoading} className="bg-purple-600 hover:bg-purple-700 text-white">
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editAdmin ? 'Save Changes' : 'Add Admin'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Admin</DialogTitle>
            <DialogDescription>Are you sure you want to remove this admin? This action cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Organization Modal */}
      <Dialog open={addOrgOpen} onOpenChange={setAddOrgOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Organization</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Organization Name *</Label>
              <Input placeholder="e.g. NorthState University" value={orgForm.name} onChange={e => setOrgForm(f => ({ ...f, name: e.target.value }))} disabled={isLoading} />
            </div>
            <div className="space-y-2">
              <Label>Organization Code *</Label>
              <Input placeholder="e.g. NSU-001" value={orgForm.code} onChange={e => setOrgForm(f => ({ ...f, code: e.target.value }))} disabled={isLoading} />
            </div>
            <div className="space-y-2">
              <Label>Admin Email *</Label>
              <Input type="email" placeholder="admin@org.edu" value={orgForm.adminEmail} onChange={e => setOrgForm(f => ({ ...f, adminEmail: e.target.value }))} disabled={isLoading} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOrgOpen(false)} disabled={isLoading}>Cancel</Button>
            <Button onClick={handleAddOrg} disabled={isLoading} className="bg-purple-600 hover:bg-purple-700 text-white">
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
const apiErrorMessage = (error: unknown, fallback: string) => {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: { data?: { message?: unknown } } }).response;
    if (typeof response?.data?.message === 'string') return response.data.message;
  }
  return fallback;
};
