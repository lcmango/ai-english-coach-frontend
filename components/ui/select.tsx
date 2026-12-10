"use client"

import { Check, ChevronDown } from "lucide-react"
import { Select as SelectPrimitive } from "radix-ui"
import { cn } from "@/lib/classNames"

export function Select({
  id, name, placeholder, options, value, required, disabled, invalid, describedBy, onValueChange, className, contentClassName,
}: {
  id: string
  name?: string
  placeholder: string
  options: Record<string, string>
  value?: string
  required?: boolean
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
  onValueChange?: (value: string) => void
  className?: string
  contentClassName?: string
}) {
  return (
    <SelectPrimitive.Root value={value} name={name} required={required} disabled={disabled} onValueChange={onValueChange}>
      <SelectPrimitive.Trigger
        id={id}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={cn(
          "flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-start text-base text-foreground data-[placeholder]:text-muted-foreground md:text-sm",
          "focus-visible:border-ring focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-ring",
          "aria-invalid:border-destructive aria-invalid:focus-visible:outline-destructive disabled:opacity-50",
          className,
        )}
      >
        {/* 受控值的文案直接渲染，首屏不用等待 Portal 里的选项挂载。 */}
        <SelectPrimitive.Value placeholder={placeholder}>
          {value && options[value] && <span className="block truncate">{options[value]}</span>}
        </SelectPrimitive.Value>
        <SelectPrimitive.Icon asChild>
          <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-muted-foreground" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          className={cn(
            "z-50 max-h-(--radix-select-content-available-height) w-(--radix-select-trigger-width) overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md",
            contentClassName,
          )}
        >
          <SelectPrimitive.Viewport>
            {Object.entries(options).map(([value, label]) => (
              <SelectPrimitive.Item key={value} value={value} className="relative flex cursor-pointer items-center rounded-sm py-2 ps-3 pe-8 text-sm outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground">
                <SelectPrimitive.ItemText>{label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute end-2">
                  <Check size={16} aria-hidden="true" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
