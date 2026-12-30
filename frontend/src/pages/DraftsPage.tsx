import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { campaignsApi, assetsApi } from "@/services/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";
import { StepIndicator } from "@/components/campaign/StepIndicator";
import { useToast } from "@/components/ui/Toast";
import {
  CheckCircle2, XCircle, RefreshCw, Edit3, AlertTriangle, FileText, Globe, ClipboardList, Rocket, ChevronDown, ChevronUp
} from "lucide-react";
import type { Asset, Campaign } from "@/types";

function assetTypeLabel(type: string) {
  if (type === "ad_copy") return "Ad Copy";
  if (type === "landing_page") return "Landing Page";
  if (type === "registration_form") return "Registration Form";
  return type;
}

function assetTypeIcon(type: string) {
  if (type === "ad_copy") return <FileText className="h-4 w-4" />;
  if (type === "landing_page") return <Globe className="h-4 w-4" />;
  return <ClipboardList className="h-4 w-4" />;
}

function ContentEditor({
  content,
  onChange,
}: {
  content: Record<string, unknown>;
  onChange: (c: Record<string, unknown>) => void;
}) {
  const [json, setJson] = useState(JSON.stringify(content, null, 2));
  const [error, setError] = useState("");

  const handleChange = (val: string) => {
    setJson(val);
    try {
      const parsed = JSON.parse(val);
      setError("");
      onChange(parsed);
    } catch {
      setError("Invalid JSON");
    }
  };

  return (
    <div>
      <textarea
        value={json}
        onChange={(e) => handleChange(e.target.value)}
        className="w-full font-mono text-xs bg-gray-900 text-gray-100 rounded-lg p-4 h-48 resize-none focus:outline-none focus:ring-2 focus:ring-edmo-600"
      />
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  );
}

function AssetCard({ asset, onRefresh }: { asset: Asset; onRefresh: () => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { id: campaignId } = useParams<{ id: string }>();
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(asset.content);
  const [expanded, setExpanded] = useState(false);

  const approve = useMutation({
    mutationFn: () => assetsApi.approve(asset.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["campaign", campaignId] });
      toast({ variant: "success", title: "Asset approved!" });
    },
    onError: (err: any) => {
      const detail = err?.response?.data?.detail;
      const violations = typeof detail === "object" ? detail.violations : [detail];
      toast({ variant: "error", title: "Cannot approve", description: violations?.join("; ") });
    },
  });

  const reject = useMutation({
    mutationFn: () => assetsApi.reject(asset.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["campaign", campaignId] });
      toast({ variant: "warning", title: "Asset rejected" });
    },
  });

  const regen = useMutation({
    mutationFn: () => assetsApi.regenerate(asset.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["campaign", campaignId] });
      toast({ variant: "success", title: "Regenerated!", description: "New version generated." });
    },
  });

  const saveEdit = useMutation({
    mutationFn: () => assetsApi.edit(asset.id, editContent),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["campaign", campaignId] });
      setEditing(false);
      toast({ variant: "success", title: "Asset updated" });
    },
  });

  const statusConfig = {
    pending: { label: "Pending Review", variant: "warning" as const },
    approved: { label: "Approved", variant: "success" as const },
    rejected: { label: "Rejected", variant: "destructive" as const },
  }[asset.status];

  return (
    <Card className={asset.status === "approved" ? "border-emerald-200" : ""}>
      <CardContent className="pt-5">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-gray-500">{assetTypeIcon(asset.asset_type)}</span>
            <div>
              <span className="font-semibold text-gray-900 text-sm">{assetTypeLabel(asset.asset_type)}</span>
              <span className="text-xs text-gray-400 ml-2">v{asset.version}</span>
            </div>
          </div>
          <Badge variant={statusConfig.variant}>{statusConfig.label}</Badge>
        </div>

        {asset.violations.length > 0 && (
          <div className="bg-red-50 border border-red-100 rounded-lg p-3 mb-3">
            <div className="flex gap-2">
              <AlertTriangle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-red-700 mb-1">Policy violations (must fix before approving):</p>
                <ul className="space-y-0.5">
                  {asset.violations.map((v, i) => (
                    <li key={i} className="text-xs text-red-600">• {v}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Content preview */}
        <button
          onClick={() => setExpanded((p) => !p)}
          className="w-full text-left bg-gray-50 rounded-lg px-3 py-2 mb-3 flex items-center justify-between"
        >
          <span className="text-xs text-gray-500">Content preview</span>
          {expanded ? <ChevronUp className="h-3 w-3 text-gray-400" /> : <ChevronDown className="h-3 w-3 text-gray-400" />}
        </button>

        {expanded && !editing && (
          <div className="bg-gray-50 rounded-lg p-3 mb-3 max-h-56 overflow-y-auto">
            <pre className="text-xs text-gray-700 whitespace-pre-wrap font-mono">
              {JSON.stringify(asset.content, null, 2)}
            </pre>
          </div>
        )}

        {editing && (
          <div className="mb-3">
            <ContentEditor content={editContent} onChange={setEditContent} />
            <div className="flex gap-2 mt-2">
              <Button size="sm" onClick={() => saveEdit.mutate()} loading={saveEdit.isPending}>Save</Button>
              <Button size="sm" variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
            </div>
          </div>
        )}

        {asset.status !== "approved" && (
          <div className="flex gap-2 flex-wrap">
            <Button
              size="sm"
              variant="success"
              onClick={() => approve.mutate()}
              loading={approve.isPending}
              disabled={asset.violations.length > 0}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditing((p) => !p)}
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => regen.mutate()}
              loading={regen.isPending}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => reject.mutate()}
              loading={reject.isPending}
            >
              <XCircle className="h-3.5 w-3.5" />
              Reject
            </Button>
          </div>
        )}

        {asset.status === "approved" && (
          <div className="flex items-center gap-2 text-emerald-600">
            <CheckCircle2 className="h-4 w-4" />
            <span className="text-sm font-medium">Approved</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function DraftsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: campaign, isLoading } = useQuery<Campaign>({
    queryKey: ["campaign", id],
    queryFn: () => campaignsApi.get(id!),
    refetchInterval: 5000,
  });

  // Auto-generate drafts if recommendations are approved but no assets exist yet
  const autoGenerated = useRef(false);
  useEffect(() => {
    if (
      !autoGenerated.current &&
      campaign &&
      campaign.status === "recommendations_approved" &&
      campaign.assets.length === 0
    ) {
      autoGenerated.current = true;
      generateDrafts.mutate();
    }
  }, [campaign]);

  const generateDrafts = useMutation({
    mutationFn: () => campaignsApi.generateDrafts(id!),
    onSuccess: (data) => {
      qc.setQueryData(["campaign", id], data);
      toast({ variant: "success", title: "Drafts generated!" });
    },
    onError: (err: any) => toast({ variant: "error", title: "Error", description: err?.response?.data?.detail }),
  });

  const launch = useMutation({
    mutationFn: () => campaignsApi.launch(id!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["campaign", id] });
      navigate(`/campaigns/${id}/launch`);
    },
    onError: (err: any) => toast({ variant: "error", title: "Cannot launch", description: err?.response?.data?.detail }),
  });

  if (isLoading || !campaign) {
    return <div className="flex justify-center py-32"><Spinner /></div>;
  }

  const totalAssets = campaign.assets.length;
  const approvedAssets = campaign.assets.filter((a) => a.status === "approved").length;
  const allApproved = totalAssets > 0 && approvedAssets === totalAssets;

  const adCopyAssets = campaign.assets.filter((a) => a.asset_type === "ad_copy");
  const landingPage = campaign.assets.find((a) => a.asset_type === "landing_page");
  const regForm = campaign.assets.find((a) => a.asset_type === "registration_form");

  return (
    <div className="p-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-6">
          <StepIndicator status={campaign.status} />
        </div>

        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-1">{campaign.brief.title}</h1>
            <p className="text-gray-500">Review and approve each asset before launch.</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-edmo-700">{approvedAssets}/{totalAssets}</p>
            <p className="text-sm text-gray-500">assets approved</p>
          </div>
        </div>

        {campaign.assets.length === 0 ? (
          <div className="text-center py-16">
            <FileText className="h-10 w-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 mb-4">No drafts generated yet.</p>
            <Button onClick={() => generateDrafts.mutate()} loading={generateDrafts.isPending}>
              Generate Drafts
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-6">
            {/* Ad Copy */}
            <div className="col-span-2">
              <h2 className="text-base font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Ad Copy ({adCopyAssets.length} channels)
              </h2>
              <div className="grid grid-cols-2 gap-4">
                {adCopyAssets.map((a) => (
                  <AssetCard key={a.id} asset={a} onRefresh={() => qc.invalidateQueries({ queryKey: ["campaign", id] })} />
                ))}
              </div>
            </div>

            {/* Landing Page */}
            {landingPage && (
              <div>
                <h2 className="text-base font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Globe className="h-4 w-4" />
                  Landing Page
                </h2>
                <AssetCard asset={landingPage} onRefresh={() => qc.invalidateQueries({ queryKey: ["campaign", id] })} />
              </div>
            )}

            {/* Registration Form */}
            {regForm && (
              <div>
                <h2 className="text-base font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <ClipboardList className="h-4 w-4" />
                  Registration Form
                </h2>
                <AssetCard asset={regForm} onRefresh={() => qc.invalidateQueries({ queryKey: ["campaign", id] })} />
              </div>
            )}

            {/* Launch bar */}
            <div className="col-span-2 mt-4">
              <div className={`rounded-xl p-5 border ${allApproved ? "bg-emerald-50 border-emerald-200" : "bg-gray-50 border-gray-200"}`}>
                <div className="flex items-center justify-between">
                  <div>
                    {allApproved ? (
                      <div>
                        <p className="font-semibold text-emerald-800">All assets approved — ready to launch!</p>
                        <p className="text-sm text-emerald-600">Your campaign will go live across all selected channels.</p>
                      </div>
                    ) : (
                      <div>
                        <p className="font-semibold text-gray-700">
                          {totalAssets - approvedAssets} asset{totalAssets - approvedAssets !== 1 ? "s" : ""} still need approval
                        </p>
                        <p className="text-sm text-gray-500">Approve all assets to unlock launch.</p>
                      </div>
                    )}
                  </div>
                  <Button
                    onClick={() => launch.mutate()}
                    loading={launch.isPending}
                    disabled={!allApproved}
                    size="lg"
                    className={allApproved ? "" : "opacity-50 cursor-not-allowed"}
                  >
                    <Rocket className="h-4 w-4" />
                    Launch Campaign
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
