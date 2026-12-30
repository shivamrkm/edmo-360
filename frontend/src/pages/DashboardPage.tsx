import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Plus, Rocket, Clock, CheckCircle2, FileText } from "lucide-react";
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
    case "drafts_ready": return { label: "Drafts Ready", variant: "warning" as const, icon: <FileText className="h-3 w-3" /> };
    case "recommendations_approved": return { label: "Drafts Needed", variant: "warning" as const, icon: <Clock className="h-3 w-3" /> };
    case "recommendations_ready": return { label: "Review Options", variant: "default" as const, icon: <Clock className="h-3 w-3" /> };
    default: return { label: "In Progress", variant: "secondary" as const, icon: <Clock className="h-3 w-3" /> };
  }
}

function campaignPath(campaign: CampaignSummary): string {
  const s = campaign.status;
  if (s === "recommendations_ready" || s === "recommendations_pending") return `/campaigns/${campaign.id}/recommendations`;
  if (s === "recommendations_approved" || s === "drafts_generating" || s === "drafts_ready") return `/campaigns/${campaign.id}/drafts`;
  if (s === "launched") return `/campaigns/${campaign.id}/launch`;
  return `/campaigns/${campaign.id}/recommendations`;
}

export function DashboardPage() {
  const { user } = useAuthStore();
  const { data: campaigns = [], isLoading } = useQuery({
    queryKey: ["campaigns"],
    queryFn: campaignsApi.list,
  });

  const launched = campaigns.filter((c: CampaignSummary) => c.status === "launched").length;
  const inProgress = campaigns.filter((c: CampaignSummary) => c.status !== "launched").length;

  return (
    <div className="p-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Welcome back, {user?.name.split(" ")[0]}
            </h1>
            <p className="text-gray-500 mt-1">Manage your campaigns for Connected University</p>
          </div>
          <Link to="/campaigns/new">
            <Button>
              <Plus className="h-4 w-4" />
              New Campaign
            </Button>
          </Link>
        </div>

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
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Your Campaigns</h2>
          {isLoading ? (
            <div className="flex justify-center py-16"><Spinner /></div>
          ) : campaigns.length === 0 ? (
            <Card>
              <CardContent className="py-16 text-center">
                <FileText className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">No campaigns yet.</p>
                <Link to="/campaigns/new" className="mt-4 inline-block">
                  <Button variant="outline" size="sm">Create your first campaign</Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {campaigns.map((c: CampaignSummary) => {
                const { label, variant, icon } = statusConfig(c.status);
                return (
                  <Link key={c.id} to={campaignPath(c)}>
                    <Card className="hover:shadow-md transition-shadow cursor-pointer">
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
                          <div className="text-edmo-600 ml-4">→</div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
