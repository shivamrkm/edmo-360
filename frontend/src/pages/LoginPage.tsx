import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { authApi } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { useToast } from "@/components/ui/Toast";
import { Zap } from "lucide-react";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});
type FormData = z.infer<typeof schema>;

const DEMO_USERS = [
  { email: "sarah.chen@connected.edu", name: "Sarah Chen", role: "Marketing", color: "bg-edmo-100 text-edmo-700" },
  { email: "michael.torres@connected.edu", name: "Michael Torres", role: "Marketing", color: "bg-edmo-100 text-edmo-700" },
  { email: "jessica.park@connected.edu", name: "Jessica Park", role: "Marketing", color: "bg-edmo-100 text-edmo-700" },
  { email: "alex.thompson@connected.edu", name: "Alex Thompson", role: "Advisor (read-only)", color: "bg-amber-100 text-amber-700" },
];

export function LoginPage() {
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      const res = await authApi.login(data.email, data.password);
      setAuth(res.user, res.access_token);
      navigate("/");
    } catch (err: any) {
      toast({
        variant: "error",
        title: "Login failed",
        description: err?.response?.data?.detail ?? "Invalid credentials",
      });
    } finally {
      setLoading(false);
    }
  };

  const fillAndSubmit = async (email: string) => {
    setValue("email", email);
    setValue("password", "Connected360!");
    setLoading(true);
    try {
      const res = await authApi.login(email, "Connected360!");
      setAuth(res.user, res.access_token);
      navigate("/");
    } catch {
      toast({ variant: "error", title: "Login failed" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-edmo-600 to-edmo-800 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Logo */}
        <div className="text-center mb-8">
          <img
            src="https://goedmo.com/wp-content/uploads/2025/09/cropped-EDMO-logo-11-1024x411.png"
            alt="EDMO"
            className="h-10 w-auto mx-auto brightness-0 invert mb-4"
          />
          <h1 className="text-white font-bold text-xl">360 Campaign Planner</h1>
          <p className="text-edmo-200 text-sm mt-1">Connected University · AI-powered marketing</p>
        </div>

        {/* Demo quick-login */}
        <div className="bg-white/10 backdrop-blur rounded-2xl p-5 mb-4 border border-white/20">
          <div className="flex items-center gap-2 mb-3">
            <Zap className="h-4 w-4 text-edmo-300" />
            <p className="text-white text-sm font-semibold">Quick demo login — click any user below</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_USERS.map((u) => (
              <button
                key={u.email}
                onClick={() => fillAndSubmit(u.email)}
                disabled={loading}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 transition-colors text-left border border-white/10 hover:border-white/30 disabled:opacity-50"
              >
                <div className="w-7 h-7 rounded-full bg-edmo-300 flex items-center justify-center shrink-0">
                  <span className="text-edmo-900 text-xs font-bold">
                    {u.name.split(" ").map((n) => n[0]).join("")}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-white text-xs font-medium truncate">{u.name}</p>
                  <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${u.color}`}>{u.role}</span>
                </div>
              </button>
            ))}
          </div>
          <p className="text-edmo-300 text-xs mt-3 text-center">Password for all accounts: <code className="bg-white/10 px-1.5 py-0.5 rounded">Connected360!</code></p>
        </div>

        {/* Manual form */}
        <div className="bg-white rounded-2xl shadow-xl p-6">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">Or sign in manually</p>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@connected.edu"
                error={errors.email?.message}
                {...register("email")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                error={errors.password?.message}
                {...register("password")}
              />
            </div>
            <Button type="submit" className="w-full" loading={loading}>
              Sign in
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
