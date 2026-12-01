"use client";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";

export function Tooltip({ children, content }) {
  return (
    <TooltipPrimitive.Provider delayDuration={250}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content className="lens-tooltip" sideOffset={6}>
            {content}
            <TooltipPrimitive.Arrow className="lens-tooltip__arrow" />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
