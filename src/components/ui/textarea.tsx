import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-20 w-full rounded-2xl border-0 bg-card px-4 py-2.5 text-base shadow-[0_3px_12px_-3px_rgb(31_18_8/0.09),0_1px_4px_-1px_rgb(31_18_8/0.05)] transition-shadow outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/45 disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 motion-reduce:transition-none aria-invalid:ring-2 aria-invalid:ring-destructive/70 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
