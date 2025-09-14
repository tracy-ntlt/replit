import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import StatsCards from "@/components/dashboard/stats-cards";
import TaskProgressChart from "@/components/dashboard/task-progress-chart";
import TeamWorkload from "@/components/dashboard/team-workload";
import RecentTasks from "@/components/dashboard/recent-tasks";
import PendingApprovals from "@/components/dashboard/pending-approvals";
import AIAgentModal from "@/components/ai/ai-agent-modal";

export default function Dashboard() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-foreground">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="flex h-screen bg-background" data-testid="dashboard-container">
      <Sidebar currentPage="dashboard" />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title="Engineering Department Dashboard"
          subtitle="Track and manage your team's progress"
        />
        
        <main className="flex-1 overflow-y-auto p-6 space-y-6" data-testid="dashboard-main">
          <StatsCards />
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <TaskProgressChart />
            </div>
            <TeamWorkload />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <RecentTasks />
            <PendingApprovals />
          </div>
        </main>
      </div>
      
      <AIAgentModal />
    </div>
  );
}
