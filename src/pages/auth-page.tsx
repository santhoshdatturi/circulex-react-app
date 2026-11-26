import { SignIn } from "@clerk/react";
import { BrandLogo } from "@/components/brand-logo";
import { BrandWordmark } from "@/components/brand-wordmark";
import { ThemeToggle } from "@/components/theme-toggle";

export function AuthPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="flex h-12 items-center justify-between border-b border-border px-6">
        <div className="flex items-center gap-2">
          <BrandLogo className="size-6 shrink-0" aria-hidden="true" />
          <BrandWordmark />
        </div>
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <SignIn
          routing="hash"
          appearance={{
            elements: {
              cardBox: "rounded-xl shadow-none border border-border",
            },
          }}
        />
      </main>
    </div>
  );
}
