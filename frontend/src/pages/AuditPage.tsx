import { useQuery } from "@tanstack/react-query";
import { auditApi } from "@/services/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";
import { formatDateTime } from "@/lib/utils";
import { ClipboardList, Shield } from "lucide-react";
import type { AuditLog } from "@/types";

const ACTION_CONFIG: Record<string, { label: string; variant: "default" | "success" | "warning" | "destructive" | "secondary" }> = {
  create_brief: { label: "Brief Created", variant: "default" },
  create_campaign: { label: "Campaign Created", variant: "default" },
  approve_recommendations: { label: "Recommendations Approved", variant: "success" },
  generate_drafts: { label: "Drafts Generated", variant: "default" },
  approve_asset: { label: "Asset Approved", variant: "success" },
  reject_asset: { label: "Asset Rejected", variant: "destructive" },
  edit_asset: { label: "Asset Edited", variant: "warning" },
  regenerate_asset: { label: "Asset Regenerated", variant: "warning" },
  toggle_option: { label: "Option Toggled", variant: "secondary" },
  edit_option_budget: { label: "Budget Updated", variant: "secondary" },
  launch_campaign: { label: "Campaign Launched", variant: "success" },
};

export function AuditPage() {
  const { data: logs = [], isLoading } = useQuery<AuditLog[]>({
    queryKey: ["audit"],
    queryFn: () => auditApi.list({ limit: 200 }),
  });

  return (
    <div className="p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-2.5 bg-edmo-50 rounded-xl">
            <Shield className="h-6 w-6 text-edmo-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Audit Log</h1>
            <p className="text-gray-500">Every approval, edit, and launch — with user and timestamp.</p>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : logs.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <ClipboardList className="h-10 w-10 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No actions recorded yet.</p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="pt-0 pb-0">
              <div className="divide-y divide-gray-50">
                {logs.map((log) => {
                  const config = ACTION_CONFIG[log.action] ?? { label: log.action, variant: "secondary" as const };
                  return (
                    <div key={log.id} className="flex items-start gap-4 py-4 px-6">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant={config.variant} className="shrink-0">{config.label}</Badge>
                          <span className="text-xs text-gray-400 font-mono">{log.entity_type}</span>
                        </div>
                        <p className="text-sm text-gray-700">
                          <span className="font-medium">{log.user.name}</span>
                          <span className="text-gray-400 ml-1">({log.user.email})</span>
                        </p>
                        {Object.keys(log.metadata).length > 0 && (
                          <p className="text-xs text-gray-400 mt-0.5 font-mono">
                            {JSON.stringify(log.metadata)}
                          </p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs text-gray-500">{formatDateTime(log.timestamp)}</p>
                        <Badge variant={log.user.role === "marketing" ? "default" : "destructive"} className="mt-1">
                          {log.user.role}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
