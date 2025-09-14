import { Link, useLocation } from "wouter";
import { BarChart3, Home, CheckSquare, FolderOpen, Clock, TrendingUp, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

interface SidebarProps {
  currentPage: string;
}

export default function Sidebar({ currentPage }: SidebarProps) {
  const [location] = useLocation();
  const { user } = useAuth();

  const navigation = [
    { name: "Dashboard", href: "/", icon: Home, id: "dashboard" },
    { name: "Task Management", href: "/tasks", icon: CheckSquare, id: "tasks" },
    { name: "Team Workload", href: "/team-workload", icon: Users, id: "team-workload" },
    { name: "Projects", href: "/projects", icon: FolderOpen, id: "projects" },
    { name: "Team Profiles", href: "/profiles", icon: Users, id: "profiles" },
    { name: "Approvals", href: "/approvals", icon: Clock, id: "approvals" },
    { name: "Analytics", href: "/analytics", icon: TrendingUp, id: "analytics" },
  ];

  const handleLogout = () => {
    window.location.href = "/api/logout";
  };

  return (
    <div className="w-64 glass-sidebar flex flex-col" data-testid="sidebar">
      {/* Logo */}
      <div className="p-6 border-b border-border/50">
        <button 
          onClick={() => window.location.reload()}
          className="flex items-center space-x-3 w-full text-left hover:bg-white/20 rounded-lg p-2 -m-2 transition-all duration-300 hover:backdrop-blur-sm"
          data-testid="button-logo-refresh"
        >
          <div className="w-10 h-10 gradient-primary rounded-lg flex items-center justify-center glow-soft">
            <BarChart3 className="text-slate-700 text-lg" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground" data-testid="text-app-name">TaskFlow</h1>
            <p className="text-xs text-muted-foreground">Department Manager</p>
          </div>
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-2" data-testid="sidebar-navigation">
        {navigation.map((item) => {
          const isActive = currentPage === item.id;
          const Icon = item.icon;
          
          return (
            <Link key={item.id} href={item.href}>
              <div
                className={`flex items-center space-x-3 px-3 py-2 rounded-lg transition-all duration-300 cursor-pointer ${
                  isActive
                    ? "gradient-primary text-slate-700 glow-soft"
                    : "text-slate-600 hover:bg-white/20 hover:text-slate-700 hover:backdrop-blur-sm"
                }`}
                data-testid={`link-nav-${item.id}`}
              >
                <Icon className="w-5 h-5" />
                <span className="font-medium">{item.name}</span>
              </div>
            </Link>
          );
        })}
      </nav>

      {/* User Profile */}
      <div className="p-4 border-t border-border/50" data-testid="sidebar-user-profile">
        <div className="flex items-center space-x-3">
          {user?.profileImageUrl ? (
            <img 
              src={user.profileImageUrl} 
              alt="Profile" 
              className="w-10 h-10 rounded-full object-cover"
              data-testid="img-profile"
            />
          ) : (
            <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center">
              <span className="text-primary-foreground font-medium">
                {user?.firstName?.[0] || user?.email?.[0] || "U"}
              </span>
            </div>
          )}
          <div className="flex-1">
            <p className="text-sm font-medium text-foreground" data-testid="text-user-name">
              {user?.firstName && user?.lastName 
                ? `${user.firstName} ${user.lastName}`
                : user?.email || "User"
              }
            </p>
            <p className="text-xs text-muted-foreground">Head Manager</p>
          </div>
          <Button 
            variant="ghost" 
            size="icon"
            onClick={handleLogout}
            className="text-muted-foreground hover:text-foreground"
            data-testid="button-logout"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </Button>
        </div>
      </div>
    </div>
  );
}
