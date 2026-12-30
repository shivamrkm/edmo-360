import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CampaignStatus } from "@/types";

const STEPS = [
  { key: "brief", label: "Brief" },
  { key: "recommendations", label: "Recommendations" },
  { key: "drafts", label: "Drafts & Assets" },
  { key: "launch", label: "Launch" },
] as const;

type StepKey = (typeof STEPS)[number]["key"];

function statusToStep(status: CampaignStatus): number {
  if (status === "recommendations_pending" || status === "recommendations_ready") return 1;
  if (status === "recommendations_approved" || status === "drafts_generating") return 2;
  if (status === "drafts_ready") return 2;
  if (status === "launched") return 3;
  return 0;
}

interface Props {
  status: CampaignStatus;
  currentStep?: StepKey;
}

export function StepIndicator({ status }: Props) {
  const activeIndex = statusToStep(status);

  return (
    <div className="flex items-center">
      {STEPS.map((step, i) => {
        const isComplete = i < activeIndex;
        const isActive = i === activeIndex;

        return (
          <div key={step.key} className="flex items-center">
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  "w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold transition-colors",
                  isComplete && "bg-edmo-600 text-white",
                  isActive && "bg-edmo-600 text-white ring-4 ring-edmo-100",
                  !isComplete && !isActive && "bg-gray-100 text-gray-400"
                )}
              >
                {isComplete ? <Check className="h-4 w-4" /> : <span>{i + 1}</span>}
              </div>
              <span
                className={cn(
                  "text-xs mt-1.5 font-medium whitespace-nowrap",
                  (isActive || isComplete) ? "text-edmo-700" : "text-gray-400"
                )}
              >
                {step.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={cn(
                  "h-0.5 w-16 mx-2 mb-5 transition-colors",
                  i < activeIndex ? "bg-edmo-600" : "bg-gray-200"
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
