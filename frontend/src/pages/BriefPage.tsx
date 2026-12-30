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
import { Sparkles } from "lucide-react";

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
      toast({ variant: "success", title: "Brief created!", description: "Generating campaign recommendations…" });
      const campaign = await campaignsApi.fromBrief(brief.id);
      navigate(`/campaigns/${campaign.id}/recommendations`);
    } catch (err: any) {
      toast({ variant: "error", title: "Failed to create brief", description: err?.response?.data?.detail });
      setLoading(false);
    }
  };

  return (
    <div className="p-8">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-full bg-edmo-600 text-white flex items-center justify-center text-sm font-bold">1</div>
            <h1 className="text-2xl font-bold text-gray-900">Create Event Brief</h1>
          </div>
          <p className="text-gray-500 ml-10">Fill in your event details and we'll generate campaign recommendations powered by AI.</p>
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
                  <Label htmlFor="program">Program</Label>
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
                  placeholder="e.g. Working professionals with 3+ years experience considering graduate school, aged 25-40"
                  rows={3}
                  error={errors.audience?.message}
                  {...register("audience")}
                />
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

              <Button type="submit" className="w-full" size="lg" loading={loading}>
                <Sparkles className="h-4 w-4" />
                {loading ? "Generating recommendations…" : "Generate Campaign Recommendations"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
