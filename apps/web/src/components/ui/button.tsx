import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

// Controls are 4px-radius ink and paper. The press sinks to 98% in 80 ms (full motion only) and
// colours change in 140 ms; there is no hover lift and no light sweep. Every size under 44px gets
// an invisible ::after that grows its hit area to 44px (Fitts's law, WCAG 2.5.5).
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-sm border bg-clip-padding text-[0.9375rem] leading-none font-semibold whitespace-nowrap outline-none select-none transition-[background-color,color,border-color,text-decoration-color,box-shadow,scale,transform] duration-[var(--dur-2)] ease-[var(--ease-ui)] active:duration-[var(--dur-1)] motion-safe:active:not-aria-[haspopup]:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground hover:bg-primary-hover aria-expanded:bg-primary-hover",
        outline: "border-input bg-transparent text-foreground hover:bg-hover aria-expanded:bg-hover",
        secondary:
          "border-transparent bg-muted text-foreground hover:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_6%)] aria-expanded:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_6%)]",
        ghost: "border-transparent hover:bg-hover hover:text-foreground aria-expanded:bg-hover aria-expanded:text-foreground",
        destructive: "border-transparent bg-destructive/10 text-destructive hover:bg-destructive/15 aria-expanded:bg-destructive/15",
        link: "border-transparent text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground",
      },
      size: {
        default: "h-11 px-4 has-data-[icon=inline-end]:pr-3.5 has-data-[icon=inline-start]:pl-3.5",
        xs: "relative h-8 gap-1 px-2.5 text-[0.8125rem] after:absolute after:-inset-1.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "relative h-10 gap-1.5 px-3.5 after:absolute after:-inset-0.5 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        lg: "h-12 px-5 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4 [&_svg:not([class*='size-'])]:size-[1.125rem]",
        // the one main action of a screen: 56 px tall, easy to hit with a thumb (Fitts's law)
        xl: "h-14 gap-2.5 px-7 text-[1.0625rem] [&_svg:not([class*='size-'])]:size-5",
        icon: "size-11",
        "icon-xs": "relative size-8 after:absolute after:-inset-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "relative size-10 after:absolute after:-inset-0.5",
        "icon-lg": "size-12 [&_svg:not([class*='size-'])]:size-5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
