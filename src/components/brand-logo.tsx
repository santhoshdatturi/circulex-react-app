import type { SVGProps } from "react";
import { cn } from "@/lib/utils";

export function BrandLogo({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      role="img"
      aria-label="Circulex"
      className={cn("size-6 shrink-0 text-foreground", className)}
      {...props}
    >
      {/* Precision ring with clean opening where top-right arm exits */}
      <path
        d="M17.67 10.17A7.25 7.25 0 1 1 13.83 6.33"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Inner X whose top-right arm breaks out of the circle */}
      <path
        d="M8.25 10.25L13.75 15.75M8.25 15.75L20.25 3.75"
        className="text-primary"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}
