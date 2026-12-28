import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium transition-[transform,background-color,opacity] duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne",
  {
    variants: {
      variant: {
        primary: "bg-champagne text-ink",
        quiet: "glass-card text-fg",
        ghost: "bg-transparent text-fg",
        danger: "bg-bad text-ink",
        line: "border border-line bg-transparent text-fg",
      },
      size: {
        md: "h-11 px-4",
        full: "h-11 w-full px-4",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export function Button({
  className,
  variant,
  size,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export function Field({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      <input
        className="h-11 w-full rounded-md border border-line bg-panel px-3 text-base text-fg outline-none placeholder:text-faint focus:border-champagne"
        {...props}
      />
    </label>
  );
}

export function TextArea({ label, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      <textarea
        className="min-h-20 w-full rounded-md border border-line bg-panel px-3 py-2 text-sm text-fg outline-none placeholder:text-faint focus:border-champagne"
        {...props}
      />
    </label>
  );
}
