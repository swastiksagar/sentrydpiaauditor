import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef, type ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 font-medium select-none transition-[transform,background-color,color,border-color,box-shadow] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-accent",
  {
    variants: {
      variant: {
        default:
          "bg-accent text-white shadow-btn hover:bg-accent-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]",
        primary:
          "bg-accent text-white shadow-btn hover:bg-accent-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]",
        glass:
          "border border-line bg-surface text-ink shadow-btn hover:bg-hover hover:border-line-strong",
        ghost:
          "text-ink-2 hover:bg-hover hover:text-ink",
        outline:
          "border border-line bg-surface text-ink shadow-btn hover:bg-hover",
        secondary:
          "bg-field text-ink shadow-btn hover:bg-hover",
        tonal:
          "bg-hover-2 text-ink hover:bg-line-strong",
        link:
          "text-accent underline-offset-4 hover:underline p-0 h-auto",
        destructive:
          "bg-red text-white shadow-btn hover:bg-red/90",
        danger:
          "bg-red text-white shadow-btn hover:bg-red/90",
      },

      size: {
        default: "h-8 rounded-control px-3 text-[12.5px]",
        sm: "h-7 rounded-control px-2.5 text-[11.5px]",
        lg: "h-9 rounded-control px-4 text-[13px]",
        icon: "size-7 rounded-control p-0 flex items-center justify-center",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, asChild, ...props },
  ref,
) {
  const Comp = asChild ? Slot : "button";
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});
