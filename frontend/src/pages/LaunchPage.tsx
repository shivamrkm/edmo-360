import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { campaignsApi } from "@/services/api";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";
import { StepIndicator } from "@/components/campaign/StepIndicator";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { Rocket, CheckCircle2, Users, DollarSign, Target } from "lucide-react";
import type { Campaign } from "@/types";

const CHANNEL_ICONS: Record<string, string> = {
  "Meta Ads": "📘", "Google Search": "🔍", "LinkedIn Ads": "💼",
  "Retargeting": "🎯", "Organic Social": "📱", "Email": "📧",
};

export function LaunchPage() {
  const { id } = useParams<{ id: string }>();
  const { data: campaign, isLoading } = useQuery<Campaign>({
    queryKey: ["campaign", id],
    queryFn: () => campaignsApi.get(id!),
  });

  if (isLoading || !campaign) return <div className="flex justify-center py-32"><Spinner /></div>;

  const launched = campaign.status === "launched";
  const selected = campaign.options.filter((o) => o.selected);

  return (
    <div className="p-8">
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <StepIndicator status={campaign.status} />
        </div>

        {/* Hero */}
        <div className={`rounded-2xl p-8 text-center mb-8 ${launched ? "bg-gradient-to-br from-edmo-600 to-edmo-800" : "bg-gray-100"}`}>
          {launched ? (
            <>
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <Rocket className="h-8 w-8 text-white" />
              </div>
              <h1 className="text-3xl font-bold text-white mb-2">Campaign Launched!</h1>
              <p className="text-edmo-200">{campaign.brief.title}</p>
              {campaign.launched_at && (
                <p className="text-edmo-300 text-sm mt-2">
                  Launched at {formatDateTime(campaign.launched_at)}
                </p>
              )}
            </>
          ) : (
            <>
              <Rocket className="h-10 w-10 text-gray-400 mx-auto mb-3" />
              <h1 className="text-2xl font-bold text-gray-700">Not Yet Launched</h1>
              <p className="text-gray-500 mt-1">Approve all assets in the Drafts step to launch.</p>
            </>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          {[
            { label: "Channels Live", value: selected.length, icon: Rocket, color: "text-edmo-600 bg-edmo-50" },
            { label: "Total Budget", value: formatCurrency(campaign.total_selected_budget), icon: DollarSign, color: "text-emerald-600 bg-emerald-50" },
            { label: "Est. Registrations", value: campaign.total_estimated_registrations, icon: Target, color: "text-amber-600 bg-amber-50" },
          ].map(({ label, value, icon: Icon, color }) => (
            <Card key={label}>
              <CardContent className="pt-5">
                <div className="flex items-center gap-3">
                  <div className={`p-2.5 rounded-xl ${color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xl font-bold text-gray-900">{value}</p>
                    <p className="text-xs text-gray-500">{label}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* What went live */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              {launched ? "What Went Live" : "Channels Selected"}
            </h2>
            <div className="space-y-3">
              {selected.map((opt) => (
                <div key={opt.id} className="flex items-center justify-between py-3 border-b border-gray-50 last:border-0">
                  <div className="flex items-center gap-3">
                    <span className="text-xl">{CHANNEL_ICONS[opt.channel] ?? "📣"}</span>
                    <div>
                      <p className="font-medium text-gray-900 text-sm">{opt.channel}</p>
                      <p className="text-xs text-gray-500">{opt.audience_description.slice(0, 60)}…</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-gray-900">{formatCurrency(opt.budget)}</p>
                    <p className="text-xs text-gray-500">{opt.estimated_registrations} est. regs</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Brief summary */}
        <Card>
          <CardContent className="pt-6">
            <h2 className="font-semibold text-gray-900 mb-4">Brief Summary</h2>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              {[
                ["Event", campaign.brief.title],
                ["Type", campaign.brief.event_type.replace(/_/g, " ")],
                ["Program", campaign.brief.program],
                ["Date", campaign.brief.event_date],
                ["Goal", `${campaign.brief.registration_goal} registrations`],
                ["Paid Budget", formatCurrency(campaign.brief.paid_budget)],
              ].map(([label, val]) => (
                <div key={label}>
                  <dt className="text-gray-500">{label}</dt>
                  <dd className="font-medium text-gray-900 capitalize">{val}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
