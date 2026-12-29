"use client";

import { CloudOff } from "lucide-react";
import { stagesDone } from "@/lib/console/people";
import { STAGE_ORDER, type Stage } from "@/lib/onboarding/types";
import { useConsole } from "./data";
import { Button, EmptyState, Panel, cn } from "./ui";

/** Onboarding at a glance: six ticks, filled as they go. */
export function StageBar({ stage, wide }: { stage: Stage; wide?: boolean }) {
  const done = stagesDone(stage);
  const total = STAGE_ORDER.length - 1;
  return (
    <span className={cn("flex shrink-0 gap-[3px]", wide ? "w-full" : "w-16")} aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn("h-1.5 flex-1 rounded-full", i < done ? "bg-brand" : i === done ? "bg-brand/35" : "bg-line")}
        />
      ))}
    </span>
  );
}

export function LoadError({ message, retry }: { message: string; retry?: () => Promise<void> }) {
  const { refreshPeople, refreshing } = useConsole();
  return (
    <Panel>
      <EmptyState
        icon={<CloudOff aria-hidden />}
        title="This did not load"
        description={message}
        action={
          <Button variant="secondary" loading={!retry && refreshing} onClick={() => void (retry ?? refreshPeople)()}>
            Try again
          </Button>
        }
      />
    </Panel>
  );
}
