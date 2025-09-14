import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import AIAgentModal from "@/components/ai/ai-agent-modal";
import TaskProgressChart from "@/components/dashboard/task-progress-chart";
import TeamPerformanceChart from "@/components/analytics/team-performance-chart";
import ProjectProgressChart from "@/components/analytics/project-progress-chart";
import WorkloadDistributionChart from "@/components/analytics/workload-distribution-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, TrendingUp, Clock, Users } from "lucide-react";

interface TaskStats {
  total: number;
  completed: number;
  inProgress: number;
  overdue: number;
}

export default function Analytics() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();

  // Fetch dashboard stats for KPIs
  const { data: stats } = useQuery<TaskStats>({
    queryKey: ["/api/dashboard/stats"],
    enabled: isAuthenticated,
  });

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

  // Calculate KPI metrics from stats
  const completionRate = stats && stats.total > 0 ? ((stats.completed / stats.total) * 100).toFixed(1) : 0;
  const overduePecentage = stats && stats.total > 0 ? ((stats.overdue / stats.total) * 100).toFixed(1) : 0;
  const inProgressPercentage = stats && stats.total > 0 ? ((stats.inProgress / stats.total) * 100).toFixed(1) : 0;

  return (
    <div className="flex h-screen bg-background" data-testid="analytics-container">
      <Sidebar currentPage="analytics" />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title="Analytics & Reports"
          subtitle="Gain insights into your team's performance and productivity"
        />
        
        <main className="flex-1 overflow-y-auto p-6 space-y-6" data-testid="analytics-main">
          {/* Performance Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="gradient-card border-border" data-testid="kpi-completion-rate">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Completion Rate
                </CardTitle>
                <TrendingUp className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{completionRate}%</div>
                <p className="text-xs text-green-400">
                  {stats?.completed || 0} of {stats?.total || 0} tasks
                </p>
              </CardContent>
            </Card>

            <Card className="gradient-card border-border" data-testid="kpi-in-progress">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  In Progress
                </CardTitle>
                <Clock className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{stats?.inProgress || 0}</div>
                <p className="text-xs text-yellow-400">{inProgressPercentage}% of total tasks</p>
              </CardContent>
            </Card>

            <Card className="gradient-card border-border" data-testid="kpi-team-utilization">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Team Utilization
                </CardTitle>
                <Users className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">
                  {stats && stats.total > 0 ? Math.round(((stats.completed + stats.inProgress) / stats.total) * 100) : 0}%
                </div>
                <p className="text-xs text-green-400">Active and completed tasks</p>
              </CardContent>
            </Card>

            <Card className="gradient-card border-border" data-testid="kpi-overdue-tasks">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Overdue Tasks
                </CardTitle>
                <BarChart3 className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{stats?.overdue || 0}</div>
                <p className="text-xs text-red-400">{overduePecentage}% of total tasks</p>
              </CardContent>
            </Card>
          </div>

          {/* Task Completion Trends */}
          <div className="grid grid-cols-1 gap-6">
            <TaskProgressChart />
          </div>

          {/* Team Performance and Project Progress */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <TeamPerformanceChart />
            <ProjectProgressChart />
          </div>

          {/* Workload Distribution */}
          <div className="grid grid-cols-1 gap-6">
            <WorkloadDistributionChart />
          </div>

          {/* AI Insights Summary */}
          <Card className="gradient-card border-border" data-testid="ai-insights-summary">
            <CardHeader>
              <CardTitle className="text-foreground">AI Insights Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="p-4 bg-muted rounded-lg">
                  <h4 className="font-medium text-foreground mb-2">Productivity Insights</h4>
                  <p className="text-sm text-muted-foreground">
                    {stats && stats.total > 0 ? (
                      `Your team has completed ${stats.completed} out of ${stats.total} tasks (${completionRate}% completion rate). ${stats.overdue > 0 ? `Focus on ${stats.overdue} overdue tasks to improve delivery timelines.` : 'Great job on staying on schedule!'}`
                    ) : (
                      'No task data available. Start creating tasks to see productivity insights.'
                    )}
                  </p>
                </div>
                <div className="p-4 bg-muted rounded-lg">
                  <h4 className="font-medium text-foreground mb-2">Resource Optimization</h4>
                  <p className="text-sm text-muted-foreground">
                    {stats && stats.inProgress > 0 ? (
                      `Currently ${stats.inProgress} tasks are in progress. Monitor team workload distribution to ensure balanced assignments and prevent bottlenecks.`
                    ) : (
                      'No tasks currently in progress. Consider planning upcoming work to maintain team productivity.'
                    )}
                  </p>
                </div>
                <div className="p-4 bg-muted rounded-lg">
                  <h4 className="font-medium text-foreground mb-2">Risk Assessment</h4>
                  <p className="text-sm text-muted-foreground">
                    {stats && stats.overdue > 0 ? (
                      `${stats.overdue} overdue tasks detected. High priority: Address these tasks immediately to prevent project delays and maintain team momentum.`
                    ) : (
                      'Low risk of delivery delays detected. Current project timeline appears to be on track for successful completion.'
                    )}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
      
      <AIAgentModal />
    </div>
  );
}
