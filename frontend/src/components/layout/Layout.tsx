import { type ReactNode } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { LayoutDashboard, PlusCircle, ClipboardList, LogOut } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { cn } from "@/lib/utils";

const NAV = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "New Campaign", href: "/campaigns/new", icon: PlusCircle },
  { label: "Audit Log", href: "/audit", icon: ClipboardList },
];

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const isMarketing = user?.role === "marketing";

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-edmo-600 flex flex-col fixed inset-y-0 left-0 z-40">
        {/* Logo */}
        <div className="p-5 border-b border-edmo-700">
          <img
            src="https://goedmo.com/wp-content/uploads/2025/09/cropped-EDMO-logo-11-1024x411.png"
            alt="EDMO"
            className="h-8 w-auto brightness-0 invert"
          />
          <p className="text-edmo-300 text-xs mt-1.5 font-medium tracking-wide">360 Campaign Planner</p>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {NAV.map(({ label, href, icon: Icon }) => (
            <Link
              key={href}
              to={href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                location.pathname === href || (href !== "/" && location.pathname.startsWith(href))
                  ? "bg-edmo-700 text-white"
                  : "text-edmo-200 hover:bg-edmo-700 hover:text-white"
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </nav>

        {/* How it works hint */}
        <div className="mx-4 mb-4 bg-edmo-700 rounded-lg p-3">
          <p className="text-edmo-300 text-xs font-semibold mb-1.5">How it works</p>
          <ol className="space-y-1">
            {["Fill event brief", "Review AI channel recommendations", "Approve content drafts", "Launch campaign"].map((step, i) => (
              <li key={i} className="flex items-center gap-2 text-xs text-edmo-200">
                <span className="w-4 h-4 rounded-full bg-edmo-300 text-edmo-900 flex items-center justify-center text-xs font-bold shrink-0">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>

        <div className="p-4 border-t border-edmo-700">
          <div className="flex items-center gap-3 mb-3 px-1">
            <div className="w-8 h-8 rounded-full bg-edmo-300 flex items-center justify-center shrink-0">
              <span className="text-edmo-900 text-xs font-bold">
                {user?.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.name}</p>
              <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${isMarketing ? "bg-edmo-300 text-edmo-900" : "bg-amber-400 text-amber-900"}`}>
                {isMarketing ? "Marketing" : "Advisor"}
              </span>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 w-full px-3 py-2 text-sm text-edmo-200 hover:text-white hover:bg-edmo-700 rounded-lg transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 ml-64 min-h-screen">{children}</main>
    </div>
  );
}
