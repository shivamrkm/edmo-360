import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { campaignsApi, assetsApi } from "@/services/api";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";
import { StepIndicator } from "@/components/campaign/StepIndicator";
import { useToast } from "@/components/ui/Toast";
import {
  CheckCircle2, XCircle, RefreshCw, Edit3, AlertTriangle,
  FileText, Globe, ClipboardList, Rocket, ChevronDown, ChevronUp, Sparkles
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

function str(v: unknown): string {
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}

function ContentPreview({ content, assetType }: { content: Record<string, unknown>; assetType: string }) {
  if (assetType === "ad_copy") {
    return (
      <div className="space-y-3">
        {!!content.headline && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Headline</p>
            <p className="text-sm font-bold text-gray-900">{str(content.headline)}</p>
          </div>
        )}
        {!!content.description && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Description</p>
            <p className="text-sm text-gray-700 leading-relaxed">{str(content.description)}</p>
          </div>
        )}
        {!!(content.cta || content.call_to_action) && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Call to Action</p>
            <span className="inline-block text-xs bg-edmo-100 text-edmo-700 px-3 py-1 rounded-full font-semibold">
              {str(content.cta ?? content.call_to_action)}
            </span>
          </div>
        )}
        {!!content.channel && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Channel</p>
            <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">{str(content.channel)}</span>
          </div>
        )}
      </div>
    );
  }

  if (assetType === "landing_page") {
    return (
      <div className="space-y-3">
        {!!content.headline && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Headline</p>
            <p className="text-sm font-bold text-gray-900">{str(content.headline)}</p>
          </div>
        )}
        {!!content.subheadline && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Subheadline</p>
            <p className="text-sm text-gray-700">{str(content.subheadline)}</p>
          </div>
        )}
        {!!(content.body_points && Array.isArray(content.body_points)) && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">Key Points</p>
            <ul className="space-y-1.5">
              {(content.body_points as unknown[]).map((point, i) => (
                <li key={i} className="flex gap-2 text-sm text-gray-700">
                  <span className="text-edmo-400 font-bold mt-0.5">•</span>
                  <span>{str(point)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {!!(content.cta_text || content.cta) && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">CTA Button</p>
            <span className="inline-block text-xs bg-edmo-100 text-edmo-700 px-3 py-1 rounded-full font-semibold">
              {str(content.cta_text ?? content.cta)}
            </span>
          </div>
        )}
        {!!(content.event_details && typeof content.event_details === "object") && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">Event Details</p>
            <div className="grid grid-cols-2 gap-1.5">
              {Object.entries(content.event_details as Record<string, unknown>).map(([k, v]) => (
                <div key={k} className="bg-gray-50 rounded px-2 py-1.5">
                  <p className="text-xs text-gray-400 capitalize">{k.replace(/_/g, " ")}</p>
                  <p className="text-xs font-medium text-gray-700">{str(v)}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (assetType === "registration_form") {
    return (
      <div className="space-y-3">
        {!!content.title && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Form Title</p>
            <p className="text-sm font-bold text-gray-900">{str(content.title)}</p>
          </div>
        )}
        {!!(content.fields && Array.isArray(content.fields)) && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">Form Fields</p>
            <div className="space-y-1.5">
              {(content.fields as Array<{ label?: string; type?: string; required?: boolean; name?: string }>).map((field, i) => (
                <div key={i} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded bg-edmo-100 text-edmo-700 text-xs flex items-center justify-center font-bold">{i + 1}</span>
                    <span className="text-sm text-gray-800 font-medium">{field.label ?? field.name ?? `Field ${i + 1}`}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {!!field.type && <span className="text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">{field.type}</span>}
                    {!!field.required && <span className="text-xs text-red-500 font-medium">required</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {!!content.consent_text && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Consent Text</p>
            <p className="text-xs text-gray-600 italic bg-gray-50 rounded p-2 leading-relaxed">{str(content.consent_text)}</p>
          </div>
        )}
        {!!(content.submit_text || content.submit_button) && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Submit Button</p>
            <span className="inline-block text-xs bg-edmo-100 text-edmo-700 px-3 py-1 rounded-full font-semibold">
              {str(content.submit_text ?? content.submit_button)}
            </span>
          </div>
        )}
      </div>
    );
  }

  // Fallback: render key-value pairs nicely (no raw JSON)
  return (
    <div className="space-y-2">
      {Object.entries(content).map(([key, val]) => (
        <div key={key}>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5">{key.replace(/_/g, " ")}</p>
          <p className="text-sm text-gray-700">
            {Array.isArray(val)
              ? (val as unknown[]).map(str).join(", ")
              : typeof val === "object" && val !== null
              ? Object.entries(val as Record<string, unknown>).map(([k, v]) => `${k}: ${str(v)}`).join(" · ")
              : str(val)}
          </p>
        </div>
      ))}
    </div>
  );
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
  const [expanded, setExpanded] = useState(true);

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
    <Card className={asset.status === "approved" ? "border-emerald-200 bg-emerald-50/30" : ""}>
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
                <p className="text-xs font-semibold text-red-700 mb-1">Policy violations — fix before approving:</p>
                <ul className="space-y-0.5">
                  {asset.violations.map((v, i) => (
                    <li key={i} className="text-xs text-red-600">• {v}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Content preview — always expanded, toggle to collapse */}
        <button
          onClick={() => setExpanded((p) => !p)}
          className="w-full text-left bg-gray-50 hover:bg-gray-100 rounded-lg px-3 py-2 mb-3 flex items-center justify-between transition-colors"
        >
          <span className="text-xs font-medium text-gray-600">Content preview</span>
          {expanded ? <ChevronUp className="h-3 w-3 text-gray-400" /> : <ChevronDown className="h-3 w-3 text-gray-400" />}
        </button>

        {expanded && !editing && (
          <div className="bg-white border border-gray-100 rounded-lg p-4 mb-3">
            <ContentPreview content={asset.content} assetType={asset.asset_type} />
          </div>
        )}

        {editing && (
          <div className="mb-3">
            <p className="text-xs text-gray-400 mb-2">Edit JSON directly:</p>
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
            <Button size="sm" variant="outline" onClick={() => setEditing((p) => !p)}>
              <Edit3 className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button size="sm" variant="outline" onClick={() => regen.mutate()} loading={regen.isPending}>
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate
            </Button>
            <Button size="sm" variant="destructive" onClick={() => reject.mutate()} loading={reject.isPending}>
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

const DRAFT_STEPS = [
  "Analyzing approved channels",
  "Writing ad copy for each channel",
  "Generating landing page content",
  "Building registration form",
  "Running policy compliance checks",
];

function DraftGeneratingScreen() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setStep((s) => (s < DRAFT_STEPS.length - 1 ? s + 1 : s));
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="p-8">
      <div className="max-w-md mx-auto text-center pt-16">
        <div className="relative mx-auto w-24 h-24 mb-8">
          <div className="absolute inset-0 rounded-full border-4 border-edmo-100" />
          <div className="absolute inset-0 rounded-full border-4 border-edmo-600 border-t-transparent animate-spin" />
          <div className="absolute inset-4 rounded-full bg-edmo-50 flex items-center justify-center">
            <Sparkles className="h-7 w-7 text-edmo-600" />
          </div>
        </div>

        <h2 className="text-2xl font-bold text-gray-900 mb-2">Generating Content Drafts</h2>
        <p className="text-gray-500 mb-10">AI is writing your ad copy, landing page, and registration form…</p>

        <div className="space-y-3 text-left bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
          {DRAFT_STEPS.map((s, i) => (
            <div key={i} className="flex items-center gap-3">
              {i < step ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
              ) : i === step ? (
                <div className="h-5 w-5 rounded-full border-2 border-edmo-600 border-t-transparent animate-spin shrink-0" />
              ) : (
                <div className="h-5 w-5 rounded-full border-2 border-gray-200 shrink-0" />
              )}
              <span className={`text-sm ${i <= step ? "text-gray-900 font-medium" : "text-gray-400"}`}>{s}</span>
            </div>
          ))}
        </div>

        <p className="text-xs text-gray-400 mt-6">Usually takes 20–40 seconds · Page will update automatically</p>
      </div>
    </div>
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
    refetchInterval: (query) => {
      const data = query.state.data as Campaign | undefined;
      if (data?.status === "recommendations_approved" && data.assets.length === 0) return 3000;
      return false;
    },
  });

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
      toast({ variant: "success", title: "Drafts ready!", description: "Review and approve each asset." });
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

  // Show generating screen while AI is working
  const isGenerating = generateDrafts.isPending ||
    (campaign.status === "recommendations_approved" && campaign.assets.length === 0);

  if (isGenerating) {
    return <DraftGeneratingScreen />;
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
            <p className="text-gray-500">Review each asset — approve, edit, or regenerate before launching.</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-edmo-600">{approvedAssets}/{totalAssets}</p>
            <p className="text-sm text-gray-500">assets approved</p>
          </div>
        </div>

        {campaign.assets.length === 0 ? (
          <div className="text-center py-16">
            <FileText className="h-10 w-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 mb-4">No drafts yet.</p>
            <Button onClick={() => generateDrafts.mutate()} loading={generateDrafts.isPending}>
              Generate Drafts
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-6">
            {adCopyAssets.length > 0 && (
              <div className="col-span-2">
                <h2 className="text-base font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Ad Copy <span className="text-gray-400 font-normal">({adCopyAssets.length} channels)</span>
                </h2>
                <div className="grid grid-cols-2 gap-4">
                  {adCopyAssets.map((a) => (
                    <AssetCard key={a.id} asset={a} onRefresh={() => qc.invalidateQueries({ queryKey: ["campaign", id] })} />
                  ))}
                </div>
              </div>
            )}

            {landingPage && (
              <div>
                <h2 className="text-base font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Globe className="h-4 w-4" />
                  Landing Page
                </h2>
                <AssetCard asset={landingPage} onRefresh={() => qc.invalidateQueries({ queryKey: ["campaign", id] })} />
              </div>
            )}

            {regForm && (
              <div>
                <h2 className="text-base font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <ClipboardList className="h-4 w-4" />
                  Registration Form
                </h2>
                <AssetCard asset={regForm} onRefresh={() => qc.invalidateQueries({ queryKey: ["campaign", id] })} />
              </div>
            )}

            <div className="col-span-2 mt-4">
              <div className={`rounded-xl p-5 border ${allApproved ? "bg-emerald-50 border-emerald-200" : "bg-gray-50 border-gray-200"}`}>
                <div className="flex items-center justify-between">
                  <div>
                    {allApproved ? (
                      <>
                        <p className="font-semibold text-emerald-800">All assets approved — ready to launch!</p>
                        <p className="text-sm text-emerald-600">Your campaign will go live across all selected channels.</p>
                      </>
                    ) : (
                      <>
                        <p className="font-semibold text-gray-700">
                          {totalAssets - approvedAssets} asset{totalAssets - approvedAssets !== 1 ? "s" : ""} still need approval
                        </p>
                        <p className="text-sm text-gray-500">Approve all assets above to unlock launch.</p>
                      </>
                    )}
                  </div>
                  <Button
                    onClick={() => launch.mutate()}
                    loading={launch.isPending}
                    disabled={!allApproved}
                    size="lg"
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
