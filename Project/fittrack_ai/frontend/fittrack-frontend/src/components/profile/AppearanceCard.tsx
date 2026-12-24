import { Monitor, Moon, Sun } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { setTheme, useTheme, type ThemeChoice } from "@/lib/theme";

const options: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Sáng", icon: Sun },
  { value: "dark", label: "Tối", icon: Moon },
  { value: "system", label: "Theo thiết bị", icon: Monitor },
];

export default function AppearanceCard() {
  const { choice } = useTheme();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Giao diện</CardTitle>
      </CardHeader>
      <CardContent>
        <fieldset>
          <legend className="mb-3 text-sm text-muted-foreground">Lựa chọn được lưu trên trình duyệt này.</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {options.map(({ value, label, icon: Icon }) => (
              <label key={value} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 transition hover:bg-muted/60 has-checked:border-emerald-600 has-checked:bg-emerald-50">
                <input type="radio" name="theme" value={value} checked={choice === value} onChange={() => setTheme(value)} className="size-4 accent-emerald-700" />
                <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                <span className="text-sm font-medium">{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </CardContent>
    </Card>
  );
}
