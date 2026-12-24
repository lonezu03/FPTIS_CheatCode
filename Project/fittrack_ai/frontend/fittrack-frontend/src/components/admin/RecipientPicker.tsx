import { useState } from "react";
import type { AdminUser } from "@/api/admin-user.api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Search and tick accounts. Locked accounts are listed only while they are still selected, so they can be removed. */
export default function RecipientPicker({ users, value, onChange }: {
  users: AdminUser[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const [keyword, setKeyword] = useState("");
  const wanted = keyword.trim().toLocaleLowerCase("vi");
  const available = users.filter((user) => user.active || value.includes(user.id));
  const shown = wanted
    ? available.filter((user) => `${user.fullName ?? ""} ${user.email}`.toLocaleLowerCase("vi").includes(wanted))
    : available;
  const selectable = shown.filter((user) => user.active).map((user) => user.id);

  return (
    <div className="space-y-2 rounded-xl border bg-background p-3">
      <Input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="Tìm theo tên hoặc email" aria-label="Tìm người nhận" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Đã chọn {value.length}/{users.filter((user) => user.active).length}</p>
        <div className="flex gap-1">
          <Button type="button" size="sm" variant="ghost" disabled={!selectable.length} onClick={() => onChange([...new Set([...value, ...selectable])])}>
            {wanted ? "Chọn kết quả" : "Chọn tất cả"}
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={!value.length} onClick={() => onChange([])}>Bỏ chọn</Button>
        </div>
      </div>
      <div className="max-h-64 overflow-y-auto overscroll-contain">
        {shown.length === 0 && <p className="p-2 text-sm text-muted-foreground">Không tìm thấy tài khoản.</p>}
        {shown.map((user) => (
          <label key={user.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/60">
            <input
              type="checkbox"
              checked={value.includes(user.id)}
              onChange={() => onChange(value.includes(user.id) ? value.filter((id) => id !== user.id) : [...value, user.id])}
              className="size-4 accent-emerald-700"
            />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">
                {user.fullName || user.email}{!user.active && <span className="font-normal text-red-700"> (đã khóa)</span>}
              </span>
              <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
