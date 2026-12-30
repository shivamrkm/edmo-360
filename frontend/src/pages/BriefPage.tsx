import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { briefsApi, campaignsApi } from "@/services/api";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { Sparkles, Brain, BarChart2, CheckCircle2 } from "lucide-react";

const schema = z.object({
  event_type: z.string().min(1, "Required"),
  program: z.string().min(2, "Required"),
  title: z.string().min(5, "Title must be at least 5 characters"),
  event_date: z.string().min(1, "Required"),
  audience: z.string().min(10, "Describe your target audience"),
  registration_goal: z.coerce.number().int().positive("Must be a positive number"),
  paid_budget: z.coerce.number().positive("Must be a positive number"),
});
type FormData = z.infer<typeof schema>;

const EVENT_TYPES = [
  { value: "webinar", label: "Webinar" },
  { value: "open_house", label: "Open House" },
  { value: "info_session", label: "Info Session" },
  { value: "campus_tour", label: "Campus Tour" },
  { value: "workshop", label: "Workshop" },
  { value: "conference", label: "Conference" },
];

const GENERATING_STEPS = [
  { icon: Brain, text: "Analyzing event brief & audience" },
  { icon: BarChart2, text: "Evaluating best-fit ad channels" },
  { icon: Sparkles, text: "Generating AI recommendations" },
  { icon: CheckCircle2, text: "Finalizing budget allocations" },
];

function GeneratingOverlay() {
  return (
    <div className="fixed inset-0 bg-edmo-900/80 backdrop-blur-sm z-50 flex items-center justify-center">
      <div className="bg-white rounded-3xl shadow-2xl p-10 max-w-sm w-full text-center mx-4">
        <div className="relative mx-auto w-20 h-20 mb-6">
          <div className="absolute inset-0 rounded-full border-4 border-edmo-100" />
          <div className="absolute inset-0 rounded-full border-4 border-edmo-600 border-t-transparent animate-spin" />
          <div className="absolute inset-3 rounded-full bg-edmo-50 flex items-center justify-center">
            <Sparkles className="h-6 w-6 text-edmo-600" />
          </div>
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">AI is thinking…</h2>
        <p className="text-gray-500 text-sm mb-8">Generating channel recommendations tailored to your event and audience.</p>
        <div className="space-y-3 text-left">
          {GENERATING_STEPS.map(({ icon: Icon, text }, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-full bg-edmo-50 flex items-center justify-center shrink-0">
                <Icon className="h-3.5 w-3.5 text-edmo-600" />
              </div>
              <span className="text-sm text-gray-600">{text}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-6">Usually takes 10–20 seconds</p>
      </div>
    </div>
  );
}

export function BriefPage({ prefill }: { prefill?: Partial<FormData> }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: prefill ?? {},
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const brief = await briefsApi.create(data);
      const campaign = await campaignsApi.fromBrief(brief.id);
      navigate(`/campaigns/${campaign.id}/recommendations`);
    } catch (err: any) {
      toast({ variant: "error", title: "Failed to create brief", description: err?.response?.data?.detail });
      setLoading(false);
    }
  };

  return (
    <>
      {loading && <GeneratingOverlay />}
      <div className="p-8">
        <div className="max-w-2xl mx-auto">
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-full bg-edmo-600 text-white flex items-center justify-center text-sm font-bold">1</div>
              <h1 className="text-2xl font-bold text-gray-900">Create Event Brief</h1>
            </div>
            <p className="text-gray-500 ml-12">Fill in your event details and AI will generate channel recommendations with budget split.</p>
          </div>

          {/* Step preview */}
          <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-1">
            {["Event Brief", "Channel Recommendations", "Content Drafts", "Launch"].map((step, i) => (
              <div key={i} className="flex items-center gap-2 shrink-0">
                <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${i === 0 ? "bg-edmo-600 text-white" : "bg-gray-100 text-gray-400"}`}>
                  <span>{i + 1}</span>
                  <span>{step}</span>
                </div>
                {i < 3 && <span className="text-gray-300">›</span>}
              </div>
            ))}
          </div>

          <Card>
            <CardContent className="pt-6">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="event_type">Event Type</Label>
                    <select
                      id="event_type"
                      className="flex h-10 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-edmo-600"
                      {...register("event_type")}
                    >
                      <option value="">Select type…</option>
                      {EVENT_TYPES.map((e) => (
                        <option key={e.value} value={e.value}>{e.label}</option>
                      ))}
                    </select>
                    {errors.event_type && <p className="text-xs text-red-600">{errors.event_type.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="program">Program / Degree</Label>
                    <Input
                      id="program"
                      placeholder="e.g. Online MBA, MS Computer Science"
                      error={errors.program?.message}
                      {...register("program")}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="title">Event Title</Label>
                  <Input
                    id="title"
                    placeholder="e.g. MBA Information Session — Spring 2025"
                    error={errors.title?.message}
                    {...register("title")}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="event_date">Event Date</Label>
                  <Input
                    id="event_date"
                    type="date"
                    error={errors.event_date?.message}
                    {...register("event_date")}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="audience">Target Audience</Label>
                  <Textarea
                    id="audience"
                    placeholder="e.g. Working professionals with 3+ years experience considering graduate school, aged 25–40, interested in career advancement"
                    rows={3}
                    error={errors.audience?.message}
                    {...register("audience")}
                  />
                  <p className="text-xs text-gray-400">Be specific — AI uses this to tailor channel recommendations and ad copy.</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="registration_goal">Registration Goal</Label>
                    <Input
                      id="registration_goal"
                      type="number"
                      placeholder="e.g. 100"
                      error={errors.registration_goal?.message}
                      {...register("registration_goal")}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="paid_budget">Paid Budget ($)</Label>
                    <Input
                      id="paid_budget"
                      type="number"
                      step="100"
                      placeholder="e.g. 5000"
                      error={errors.paid_budget?.message}
                      {...register("paid_budget")}
                    />
                  </div>
                </div>

                <div className="bg-edmo-50 rounded-xl p-4 border border-edmo-100">
                  <div className="flex gap-3">
                    <Sparkles className="h-5 w-5 text-edmo-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-edmo-800 mb-0.5">What happens next</p>
                      <p className="text-xs text-edmo-700">Gemini AI will analyze your brief and generate 4–6 channel recommendations (Meta, Google, LinkedIn, etc.) with estimated registrations and budget split. Takes ~15 seconds.</p>
                    </div>
                  </div>
                </div>

                <Button type="submit" className="w-full" size="lg" loading={loading}>
                  <Sparkles className="h-4 w-4" />
                  Generate Campaign Recommendations
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
