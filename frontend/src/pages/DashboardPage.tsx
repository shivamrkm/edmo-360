import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Plus, Rocket, Clock, FileText, ArrowRight, Sparkles, CheckCircle2, Megaphone } from "lucide-react";
import { campaignsApi } from "@/services/api";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useAuthStore } from "@/store/authStore";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { CampaignSummary, CampaignStatus } from "@/types";

function statusConfig(status: CampaignStatus) {
  switch (status) {
    case "launched": return { label: "Launched", variant: "success" as const, icon: <Rocket className="h-3 w-3" /> };
    case "drafts_ready": return { label: "Review Drafts", variant: "warning" as const, icon: <FileText className="h-3 w-3" /> };
    case "recommendations_approved": return { label: "Generating Drafts", variant: "warning" as const, icon: <Clock className="h-3 w-3" /> };
    case "recommendations_ready": return { label: "Review Channels", variant: "default" as const, icon: <Clock className="h-3 w-3" /> };
    default: return { label: "In Progress", variant: "secondary" as const, icon: <Clock className="h-3 w-3" /> };
  }
}

function statusHint(status: CampaignStatus): string {
  switch (status) {
    case "recommendations_ready": return "Select channels & approve →";
    case "recommendations_approved": return "AI is generating drafts…";
    case "drafts_ready": return "Approve content to launch →";
    case "launched": return "Live!";
    default: return "Continue →";
  }
}

function campaignPath(campaign: CampaignSummary): string {
  const s = campaign.status;
  if (s === "recommendations_ready" || s === "recommendations_pending") return `/campaigns/${campaign.id}/recommendations`;
  if (s === "recommendations_approved" || s === "drafts_generating" || s === "drafts_ready") return `/campaigns/${campaign.id}/drafts`;
  if (s === "launched") return `/campaigns/${campaign.id}/launch`;
  return `/campaigns/${campaign.id}/recommendations`;
}

const HOW_IT_WORKS = [
  { icon: FileText, title: "Fill Event Brief", desc: "Describe your event: type, program, date, budget, and audience." },
  { icon: Sparkles, title: "AI Recommends Channels", desc: "Gemini AI suggests the best ad channels with budget split and estimated registrations." },
  { icon: CheckCircle2, title: "Review Content Drafts", desc: "AI generates ad copy, landing page, and registration form. Approve, edit, or regenerate." },
  { icon: Megaphone, title: "Launch Campaign", desc: "One click to launch across all approved channels." },
];

export function DashboardPage() {
  const { user } = useAuthStore();
  const { data: campaigns = [], isLoading } = useQuery({
    queryKey: ["campaigns"],
    queryFn: campaignsApi.list,
  });

  const launched = campaigns.filter((c: CampaignSummary) => c.status === "launched").length;
  const inProgress = campaigns.filter((c: CampaignSummary) => c.status !== "launched").length;
  const isMarketing = user?.role === "marketing";

  return (
    <div className="p-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Welcome, {user?.name.split(" ")[0]}
            </h1>
            <p className="text-gray-500 mt-1">
              {isMarketing
                ? "Manage your campaigns for Connected University"
                : "You have read-only access as an Admissions Advisor"}
            </p>
          </div>
          {isMarketing && (
            <Link to="/campaigns/new">
              <Button>
                <Plus className="h-4 w-4" />
                New Campaign
              </Button>
            </Link>
          )}
        </div>

        {!isMarketing && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex gap-3">
            <span className="text-amber-500 text-lg">ℹ️</span>
            <div>
              <p className="text-sm font-semibold text-amber-800">Admissions Advisor Access</p>
              <p className="text-sm text-amber-700">You can view campaigns and audit logs, but cannot create or modify campaigns.</p>
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          {[
            { label: "Total Campaigns", value: campaigns.length, icon: FileText, color: "text-edmo-600 bg-edmo-50" },
            { label: "Launched", value: launched, icon: Rocket, color: "text-emerald-600 bg-emerald-50" },
            { label: "In Progress", value: inProgress, icon: Clock, color: "text-amber-600 bg-amber-50" },
          ].map(({ label, value, icon: Icon, color }) => (
            <Card key={label}>
              <CardContent className="pt-6">
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-xl ${color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-gray-900">{value}</p>
                    <p className="text-sm text-gray-500">{label}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Campaigns */}
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Campaigns</h2>
          {isLoading ? (
            <div className="flex justify-center py-16"><Spinner /></div>
          ) : campaigns.length === 0 ? (
            <div>
              {/* Empty state CTA */}
              <Card className="mb-6 border-edmo-200 bg-edmo-50">
                <CardContent className="py-8 text-center">
                  <div className="w-14 h-14 bg-edmo-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <Sparkles className="h-7 w-7 text-white" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 mb-2">Create your first campaign</h3>
                  <p className="text-gray-500 text-sm mb-5 max-w-sm mx-auto">
                    Fill in a simple event brief and let AI generate channel recommendations, ad copy, and a landing page — in under a minute.
                  </p>
                  {isMarketing && (
                    <Link to="/campaigns/new">
                      <Button size="lg">
                        <Plus className="h-4 w-4" />
                        Start New Campaign
                      </Button>
                    </Link>
                  )}
                </CardContent>
              </Card>

              {/* How it works */}
              <h3 className="text-base font-semibold text-gray-700 mb-3">How it works</h3>
              <div className="grid grid-cols-4 gap-4">
                {HOW_IT_WORKS.map(({ icon: Icon, title, desc }, i) => (
                  <Card key={i}>
                    <CardContent className="pt-5">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-7 h-7 rounded-full bg-edmo-600 text-white flex items-center justify-center text-xs font-bold shrink-0">{i + 1}</div>
                        <Icon className="h-4 w-4 text-edmo-600" />
                      </div>
                      <p className="text-sm font-semibold text-gray-900 mb-1">{title}</p>
                      <p className="text-xs text-gray-500">{desc}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {campaigns.map((c: CampaignSummary) => {
                const { label, variant, icon } = statusConfig(c.status);
                const hint = statusHint(c.status);
                return (
                  <Link key={c.id} to={campaignPath(c)}>
                    <Card className="hover:shadow-md transition-all cursor-pointer hover:border-edmo-200 group">
                      <CardContent className="py-4">
                        <div className="flex items-center justify-between">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-1">
                              <h3 className="font-semibold text-gray-900 truncate">{c.brief.title}</h3>
                              <Badge variant={variant} className="flex items-center gap-1 shrink-0">
                                {icon}
                                {label}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-4 text-sm text-gray-500">
                              <span>{c.brief.program}</span>
                              <span>·</span>
                              <span>{c.brief.event_type.replace(/_/g, " ")}</span>
                              <span>·</span>
                              <span>Budget: {formatCurrency(c.brief.paid_budget)}</span>
                              <span>·</span>
                              <span>{formatDate(c.created_at)}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-edmo-600 ml-4 group-hover:gap-3 transition-all">
                            <span className="text-xs font-medium text-gray-400 group-hover:text-edmo-600">{hint}</span>
                            <ArrowRight className="h-4 w-4" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}

              {isMarketing && (
                <Link to="/campaigns/new" className="block">
                  <Card className="border-dashed border-gray-300 hover:border-edmo-400 hover:bg-edmo-50 transition-colors cursor-pointer">
                    <CardContent className="py-4 flex items-center justify-center gap-2 text-gray-400 hover:text-edmo-600">
                      <Plus className="h-4 w-4" />
                      <span className="text-sm font-medium">New campaign</span>
                    </CardContent>
                  </Card>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
