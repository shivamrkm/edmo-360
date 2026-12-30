import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { campaignsApi } from "@/services/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { StepIndicator } from "@/components/campaign/StepIndicator";
import { useToast } from "@/components/ui/Toast";
import { formatCurrency } from "@/lib/utils";
import { Target, TrendingUp, DollarSign, Users, CheckCircle2, AlertCircle } from "lucide-react";
import type { CampaignOption, Campaign } from "@/types";

const CHANNEL_ICONS: Record<string, string> = {
  "Meta Ads": "📘",
  "Google Search": "🔍",
  "LinkedIn Ads": "💼",
  "Retargeting": "🎯",
  "Organic Social": "📱",
  "Email": "📧",
};

function OptionCard({
  option,
  goal,
  onToggle,
  onBudgetChange,
}: {
  option: CampaignOption;
  goal: number;
  onToggle: (selected: boolean) => void;
  onBudgetChange: (budget: number) => void;
}) {
  const [localBudget, setLocalBudget] = useState(option.budget.toString());
  const contributionPct = goal > 0 ? Math.min(100, Math.round((option.estimated_registrations / goal) * 100)) : 0;

  const handleBudgetBlur = () => {
    const val = parseFloat(localBudget);
    if (!isNaN(val) && val >= 0) onBudgetChange(val);
  };

  return (
    <Card
      className={`cursor-pointer transition-all ${
        option.selected ? "ring-2 ring-edmo-600 shadow-md" : "hover:shadow-sm"
      }`}
      onClick={() => onToggle(!option.selected)}
    >
      <CardContent className="pt-5">
        <div className="flex items-start gap-3">
          <div className="text-2xl">{CHANNEL_ICONS[option.channel] ?? "📣"}</div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-semibold text-gray-900">{option.channel}</h3>
              {option.selected && (
                <CheckCircle2 className="h-5 w-5 text-edmo-600 shrink-0" />
              )}
            </div>
            <p className="text-sm text-gray-500 mb-3">{option.reason}</p>
            <p className="text-xs text-gray-400 mb-4">
              <Users className="h-3 w-3 inline mr-1" />
              {option.audience_description}
            </p>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-gray-50 rounded-lg p-2.5">
                <p className="text-xs text-gray-500 mb-1">Budget</p>
                {option.selected ? (
                  <input
                    type="number"
                    value={localBudget}
                    onChange={(e) => setLocalBudget(e.target.value)}
                    onBlur={handleBudgetBlur}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full text-sm font-semibold text-gray-900 bg-white border border-gray-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-edmo-600"
                  />
                ) : (
                  <p className="text-sm font-semibold text-gray-900">{formatCurrency(option.budget)}</p>
                )}
              </div>
              <div className="bg-gray-50 rounded-lg p-2.5">
                <p className="text-xs text-gray-500 mb-1">CPR</p>
                <p className="text-sm font-semibold text-gray-900">{formatCurrency(option.cost_per_registration)}</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-2.5">
                <p className="text-xs text-gray-500 mb-1">Est. Registrations</p>
                <p className="text-sm font-semibold text-edmo-700">{option.estimated_registrations}</p>
              </div>
            </div>

            {contributionPct > 0 && (
              <div className="mt-3">
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>Contribution to goal</span>
                  <span>{contributionPct}%</span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-edmo-500 rounded-full"
                    style={{ width: `${contributionPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function RecommendationsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: campaign, isLoading } = useQuery<Campaign>({
    queryKey: ["campaign", id],
    queryFn: () => campaignsApi.get(id!),
  });

  const updateOption = useMutation({
    mutationFn: ({ optionId, data }: { optionId: string; data: unknown }) =>
      campaignsApi.updateOption(id!, optionId, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["campaign", id] }),
  });

  const approve = useMutation({
    mutationFn: () => campaignsApi.approveRecommendations(id!),
    onSuccess: (data) => {
      qc.setQueryData(["campaign", id], data);
      toast({ variant: "success", title: "Recommendations approved!", description: "Generating ad copy, landing page, and registration form…" });
      navigate(`/campaigns/${id}/drafts`);
    },
    onError: (err: any) => {
      toast({ variant: "error", title: "Cannot approve", description: err?.response?.data?.detail });
    },
  });

  if (isLoading || !campaign) {
    return <div className="flex justify-center py-32"><Spinner /></div>;
  }

  const selected = campaign.options.filter((o) => o.selected);
  const totalBudget = selected.reduce((s, o) => s + o.budget, 0);
  const totalEst = selected.reduce((s, o) => s + o.estimated_registrations, 0);
  const goalGap = campaign.brief.registration_goal - totalEst;

  return (
    <div className="p-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-6">
          <StepIndicator status={campaign.status} />
        </div>

        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">{campaign.brief.title}</h1>
          <p className="text-gray-500">Select the channels you want to run. You can adjust budgets per channel.</p>
        </div>

        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2 space-y-4">
            {campaign.options.map((opt) => (
              <OptionCard
                key={opt.id}
                option={opt}
                goal={campaign.brief.registration_goal}
                onToggle={(selected) => updateOption.mutate({ optionId: opt.id, data: { selected } })}
                onBudgetChange={(budget) => updateOption.mutate({ optionId: opt.id, data: { budget } })}
              />
            ))}
          </div>

          {/* Summary sidebar */}
          <div className="space-y-4">
            <Card className="sticky top-6">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Campaign Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Channels selected</span>
                    <span className="font-semibold">{selected.length}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Total budget</span>
                    <span className="font-semibold">{formatCurrency(totalBudget)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Paid budget</span>
                    <span className="font-semibold">{formatCurrency(campaign.brief.paid_budget)}</span>
                  </div>
                  <div className="border-t border-gray-100 pt-3">
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-gray-500">Est. registrations</span>
                      <span className="font-semibold text-edmo-700">{totalEst}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Goal</span>
                      <span className="font-semibold">{campaign.brief.registration_goal}</span>
                    </div>
                    <div className="mt-2 h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${totalEst >= campaign.brief.registration_goal ? "bg-emerald-500" : "bg-edmo-500"}`}
                        style={{ width: `${Math.min(100, (totalEst / campaign.brief.registration_goal) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                {goalGap > 0 && selected.length > 0 && (
                  <div className="bg-amber-50 border border-amber-100 rounded-lg p-3">
                    <div className="flex gap-2">
                      <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                      <p className="text-xs text-amber-700">
                        {goalGap} registrations short of goal. Consider adding more channels or increasing budgets.
                      </p>
                    </div>
                  </div>
                )}

                {totalEst >= campaign.brief.registration_goal && (
                  <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-3">
                    <div className="flex gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <p className="text-xs text-emerald-700">On track to meet your registration goal!</p>
                    </div>
                  </div>
                )}

                <Button
                  className="w-full"
                  onClick={() => approve.mutate()}
                  loading={approve.isPending}
                  disabled={selected.length === 0}
                >
                  Approve & Generate Drafts
                </Button>
                {selected.length === 0 && (
                  <p className="text-xs text-center text-gray-400">Select at least one channel</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
