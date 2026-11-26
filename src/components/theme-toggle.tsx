import { useEffect } from "react";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const THEME_OPTIONS = [
  { value: "system", label: "System", icon: MonitorIcon },
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
] as const;

export function ThemeToggle() {
  const { theme = "system", resolvedTheme, setTheme } = useTheme();

  useEffect(() => {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (!meta) {
      return;
    }
    const content = theme === "light" || theme === "dark" ? theme : "light dark";
    meta.setAttribute("content", content);
  }, [theme]);

  const ActiveIcon = resolvedTheme === "dark" ? MoonIcon : SunIcon;
  const systemHint = resolvedTheme === "dark" ? "Dark" : "Light";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Theme preference"
            className="text-muted-foreground hover:text-foreground"
          />
        }
      >
        <ActiveIcon className="size-4" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {THEME_OPTIONS.map((option) => {
          const Icon = option.icon;
          const isSelected = theme === option.value;
          return (
            <DropdownMenuItem
              key={option.value}
              onClick={() => setTheme(option.value)}
              className="flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2">
                <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                <span>
                  {option.value === "system" ? `${option.label} (${systemHint})` : option.label}
                </span>
              </span>
              {isSelected ? (
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Active
                </span>
              ) : null}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
