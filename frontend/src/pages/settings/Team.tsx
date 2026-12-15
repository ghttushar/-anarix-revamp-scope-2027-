import { useState } from "react";
import { mockRequest } from "@/lib/mockApi";
import { Field, useFieldValidation } from "@/components/kit/Field";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { UnderlineTabs } from "@/components/advertising/UnderlineTabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { SortableTableHead } from "@/components/tables/SortableTableHead";
import { useTableSortPin } from "@/components/tables/sortRows";
import { TablePagination } from "@/components/tables/TablePagination";
import { NameCell } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { UserPlus, Send } from "lucide-react";
import { toast } from "@/lib/toast";
import { AppTaskbar } from "@/components/layout/AppTaskbar";
import { DataTableToolbar } from "@/components/advertising/DataTableToolbar";

const mockUsers = [
  { id: "u1", name: "John Smith", email: "john@company.com", role: "Admin", status: "active", lastLogin: "2025-12-02 09:15" },
  { id: "u2", name: "Sarah Johnson", email: "sarah@company.com", role: "Analyst", status: "active", lastLogin: "2025-12-01 16:42" },
  { id: "u3", name: "Mike Chen", email: "mike@company.com", role: "Viewer", status: "active", lastLogin: "2025-11-28 11:30" },
  { id: "u4", name: "Emily Davis", email: "emily@company.com", role: "Analyst", status: "inactive", lastLogin: "2025-10-15 08:00" },
];

const mockInvites = [
  { id: "inv1", email: "alex@partner.com", role: "Analyst", status: "pending", sentAt: "2025-12-01 10:00" },
  { id: "inv2", email: "lisa@agency.com", role: "Viewer", status: "accepted", sentAt: "2025-11-28 14:30" },
  { id: "inv3", email: "tom@brand.com", role: "Analyst", status: "expired", sentAt: "2025-11-01 09:00" },
];

const roleColors: Record<string, string> = { Admin: "bg-primary/10 text-primary-text", Analyst: "bg-accent/20 text-accent-foreground", Viewer: "bg-muted text-muted-foreground" };


const breadcrumbItems = [
  { label: "Settings", href: "/settings/team" },
  { label: "Team" },
];
export default function Team() {
  const [teamTab, setTeamTab] = useState("members");
  const [showAddUser, setShowAddUser] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState("Viewer");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("Viewer");

  // Errors sit next to the field, say the fix, and appear once the user has finished typing (§11).
  const emailRule = (v: string) => (!v.trim() ? "Enter an email address" : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? (v.includes("@") ? "Finish the address, like name@example.com" : "Add an @ sign, like name@example.com") : null);
  const addV = useFieldValidation({ name: (v) => (v.trim() ? null : "Enter their name"), email: emailRule });
  const inviteV = useFieldValidation({ email: emailRule });
  const [adding, setAdding] = useState(false);
  const [inviting, setInviting] = useState(false);

  const handleAddUser = async () => {
    if (!addV.validateAll({ name: newName, email: newEmail })) return;
    setAdding(true);
    try {
      await mockRequest();
      toast.success(`${newName} invited as ${newRole}`, { description: `An invite is on its way to ${newEmail}.` });
      setShowAddUser(false);
      setNewName("");
      setNewEmail("");
      setNewRole("Viewer");
      addV.clear();
    } catch {
      toast.error("Invite wasn't sent", { description: "Their details are still here — try again." });
    } finally {
      setAdding(false);
    }
  };

  const handleSendInvite = async () => {
    if (!inviteV.validateAll({ email: inviteEmail })) return;
    setInviting(true);
    try {
      await mockRequest();
      toast.success("Invitation sent", { description: `${inviteEmail} · ${inviteRole}` });
      setInviteEmail("");
      inviteV.clear();
    } catch {
      toast.error("Invitation wasn't sent", { description: "The address is still there — try again." });
    } finally {
      setInviting(false);
    }
  };

  const [memberSearch, setMemberSearch] = useState("");
  const members = useTableSortPin(["name", "email", "role", "lastLogin"]);
  const invites = useTableSortPin(["email", "role", "sentAt"]);
  const [memberPage, setMemberPage] = useState(1);
  const [memberPageSize, setMemberPageSize] = useState(10);
  const [invitePage, setInvitePage] = useState(1);
  const [invitePageSize, setInvitePageSize] = useState(10);
  const memberRows = members.sort(mockUsers.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(memberSearch.trim().toLowerCase())));
  const inviteRows = invites.sort(mockInvites);

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader title="Team" subtitle="Who's on the team, and who's still to join" />
        <AppTaskbar />

        <Tabs value={teamTab} onValueChange={setTeamTab} className="space-y-4">
          <UnderlineTabs
            sticky
            tabs={[{ value: "members", label: "Members" }, { value: "invitations", label: "Invitations" }]}
            value={teamTab}
            onChange={setTeamTab}
          />

          <TabsContent value="members" className="space-y-4">
            <DataTableToolbar
              searchValue={memberSearch}
              onSearchChange={(v) => { setMemberSearch(v); setMemberPage(1); }}
              searchPlaceholder="Search members by name or email"
              primaryAction={{ label: "Invite user", onClick: () => setShowAddUser(true) }}
            />
            <div data-table-frame className="rounded-lg border border-border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortableTableHead field="name" {...members.sp} {...members.pin("name", undefined, true)}>Name</SortableTableHead>
                    <SortableTableHead field="email" {...members.sp} {...members.pin("email", undefined, true)}>Email</SortableTableHead>
                    <SortableTableHead field="role" {...members.sp} {...members.pin("role", undefined, true)}>Role</SortableTableHead>
                    <SortableTableHead field="lastLogin" {...members.sp} {...members.pin("lastLogin", undefined, true)}>Last Login</SortableTableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {memberRows.slice((memberPage - 1) * memberPageSize, memberPage * memberPageSize).map((u) => (
                    <TableRow key={u.id} className="group">
                      <TableCell {...members.pin("name", "font-medium")}><NameCell name={u.name} status={u.status} /></TableCell>
                      <TableCell {...members.pin("email", "text-muted-foreground")}>{u.email}</TableCell>
                      <TableCell {...members.pin("role")}><Badge className={roleColors[u.role]}>{u.role}</Badge></TableCell>
                      <TableCell {...members.pin("lastLogin", "text-muted-foreground")}>{u.lastLogin}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <TablePagination page={memberPage} pageSize={memberPageSize} totalItems={memberRows.length} onPageChange={setMemberPage} onPageSizeChange={(n) => { setMemberPageSize(n); setMemberPage(1); }} />
            </div>
          </TabsContent>

          <TabsContent value="invitations" className="space-y-4">
            <div className="rounded-lg border border-border bg-card p-4 space-y-4">
              <h2 className="font-heading text-base font-medium text-foreground">Send Invitation</h2>
              <div className="flex items-start gap-3">
                <Field label="Email address" className="flex-1" error={inviteV.error("email")}>
                  <Input placeholder="name@company.com" type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} {...inviteV.bind("email", inviteEmail)} />
                </Field>
                <div className="space-y-1">
                <span className="block text-xs font-medium text-foreground">Role</span>
                <Select value={inviteRole} onValueChange={setInviteRole}>
                  <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Admin">Admin</SelectItem>
                    <SelectItem value="Analyst">Analyst</SelectItem>
                    <SelectItem value="Viewer">Viewer</SelectItem>
                  </SelectContent>
                </Select>
                </div>
                <Button onClick={handleSendInvite} loading={inviting} className="mt-5"><Send className="h-4 w-4 mr-2" />Send invite</Button>
              </div>
            </div>

            <div data-table-frame className="rounded-lg border border-border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortableTableHead field="email" {...invites.sp} {...invites.pin("email", undefined, true)}>Email</SortableTableHead>
                    <SortableTableHead field="role" {...invites.sp} {...invites.pin("role", undefined, true)}>Role</SortableTableHead>
                    <SortableTableHead field="sentAt" {...invites.sp} {...invites.pin("sentAt", undefined, true)}>Sent</SortableTableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inviteRows.slice((invitePage - 1) * invitePageSize, invitePage * invitePageSize).map((inv) => (
                    <TableRow key={inv.id} className="group">
                      <TableCell {...invites.pin("email", "font-medium")}><NameCell name={inv.email} status={inv.status} /></TableCell>
                      <TableCell {...invites.pin("role", "text-muted-foreground")}>{inv.role}</TableCell>
                      <TableCell {...invites.pin("sentAt", "text-muted-foreground")}>{inv.sentAt}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <TablePagination page={invitePage} pageSize={invitePageSize} totalItems={inviteRows.length} onPageChange={setInvitePage} onPageSizeChange={(n) => { setInvitePageSize(n); setInvitePage(1); }} />
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={showAddUser} onOpenChange={setShowAddUser}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add New User</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <Field label="Name" error={addV.error("name")}><Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Priya Shah" {...addV.bind("name", newName)} /></Field>
            <Field label="Email" error={addV.error("email")}><Input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="name@company.com" type="email" {...addV.bind("email", newEmail)} /></Field>
            <div>
              <Label>Role</Label>
              <Select value={newRole} onValueChange={setNewRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Admin">Admin</SelectItem>
                  <SelectItem value="Analyst">Analyst</SelectItem>
                  <SelectItem value="Viewer">Viewer</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="text" onClick={() => setShowAddUser(false)}>Cancel</Button>
            <Button onClick={handleAddUser} loading={adding}>Send invite</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
</AppLayout>
  );
}
