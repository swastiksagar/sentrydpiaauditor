import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tracking-tight transition-colors leading-none",
  {
    variants: {
      variant: {
        default:
          "bg-accent-tint text-accent border border-accent/20",
        secondary:
          "bg-field text-ink-2 border border-line",
        destructive:
          "bg-red-tint text-red border border-red/20",
        outline:
          "border border-line bg-surface text-ink-2 shadow-2xs",
        success:
          "bg-green-tint text-green border border-green/20",
        warning:
          "bg-orange-tint text-orange border border-orange/20",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
