import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { PieChart, Pie, Cell, Legend, ResponsiveContainer } from "recharts";
import { Badge } from "@/components/ui/badge";

interface ProjectProgressData {
  projectId: string;
  projectName: string;
  totalTasks: number;
  completedTasks: number;
  progressPercentage: number;
  status: string;
}

export default function ProjectProgressChart() {
  const { data: projectData, isLoading } = useQuery<ProjectProgressData[]>({
    queryKey: ["/api/analytics/project-progress"],
    queryFn: async () => {
      const response = await fetch(`/api/analytics/project-progress`, {
        credentials: "include",
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch project progress data');
      }
      
      return response.json();
    },
  });

  // Colors for different progress ranges
  const getProgressColor = (percentage: number) => {
    if (percentage >= 90) return "#22c55e"; // green
    if (percentage >= 70) return "#eab308"; // yellow
    if (percentage >= 40) return "#f97316"; // orange
    return "#ef4444"; // red
  };

  // Prepare data for pie chart showing project distribution by status
  const statusData = projectData?.reduce((acc, project) => {
    const status = project.status;
    const existing = acc.find(item => item.status === status);
    
    if (existing) {
      existing.count += 1;
      existing.totalTasks += project.totalTasks;
    } else {
      acc.push({
        status,
        count: 1,
        totalTasks: project.totalTasks,
        color: status === 'completed' ? '#22c55e' : 
               status === 'active' ? '#3b82f6' : 
               status === 'planning' ? '#f97316' : '#6b7280'
      });
    }
    
    return acc;
  }, [] as Array<{ status: string; count: number; totalTasks: number; color: string }>) || [];

  const chartConfig = {
    completed: { label: "Completed", color: "#22c55e" },
    active: { label: "Active", color: "#3b82f6" },
    planning: { label: "Planning", color: "#f97316" },
    on_hold: { label: "On Hold", color: "#6b7280" },
  };

  if (isLoading) {
    return (
      <Card className="gradient-card border-border">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-foreground">
            Project Progress Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-80 flex items-center justify-center">
            <div className="animate-pulse space-y-3 w-full">
              <div className="h-4 bg-muted rounded w-48"></div>
              <div className="h-48 bg-muted rounded"></div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="gradient-card border-border" data-testid="project-progress-chart">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-foreground">
          Project Progress Overview
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Project Status Distribution Pie Chart */}
          <div>
            <h4 className="text-sm font-medium text-foreground mb-4">Projects by Status</h4>
            <ChartContainer config={chartConfig} className="h-64" data-testid="project-status-pie">
              <PieChart>
                <Pie
                  data={statusData}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  dataKey="count"
                  nameKey="status"
                  label={({ status, count }) => `${status}: ${count}`}
                  labelLine={false}
                >
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <ChartTooltip 
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-background border border-border rounded-lg p-2 shadow-lg">
                          <p className="font-medium">{data.status}</p>
                          <p className="text-sm text-muted-foreground">
                            {data.count} projects ({data.totalTasks} total tasks)
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
              </PieChart>
            </ChartContainer>
          </div>

          {/* Individual Project Progress */}
          <div>
            <h4 className="text-sm font-medium text-foreground mb-4">Individual Project Progress</h4>
            <div className="space-y-3 max-h-64 overflow-y-auto" data-testid="project-progress-list">
              {projectData?.map((project) => (
                <div 
                  key={project.projectId} 
                  className="flex items-center justify-between p-3 bg-muted rounded-lg"
                  data-testid={`project-progress-${project.projectId}`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-sm font-medium text-foreground truncate">
                        {project.projectName}
                      </p>
                      <Badge 
                        variant="outline" 
                        className={
                          project.status === 'completed' ? 'border-green-500 text-green-500' :
                          project.status === 'active' ? 'border-blue-500 text-blue-500' :
                          project.status === 'planning' ? 'border-orange-500 text-orange-500' :
                          'border-gray-500 text-gray-500'
                        }
                      >
                        {project.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-muted-foreground/20 rounded-full h-2">
                        <div 
                          className="h-2 rounded-full transition-all duration-300"
                          style={{ 
                            width: `${project.progressPercentage}%`,
                            backgroundColor: getProgressColor(project.progressPercentage)
                          }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {project.completedTasks}/{project.totalTasks}
                      </span>
                    </div>
                  </div>
                  <div className="ml-4 text-right">
                    <div 
                      className="text-lg font-bold"
                      style={{ color: getProgressColor(project.progressPercentage) }}
                    >
                      {project.progressPercentage.toFixed(0)}%
                    </div>
                  </div>
                </div>
              ))}
              {(!projectData || projectData.length === 0) && (
                <div className="text-center text-muted-foreground py-8">
                  <p>No projects found</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="font-medium text-foreground">Total Projects</div>
            <div className="text-lg font-bold text-primary">
              {projectData?.length || 0}
            </div>
          </div>
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="font-medium text-foreground">Avg Progress</div>
            <div className="text-lg font-bold text-primary">
              {projectData && projectData.length > 0 
                ? (projectData.reduce((sum, project) => sum + project.progressPercentage, 0) / projectData.length).toFixed(1)
                : 0}%
            </div>
          </div>
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="font-medium text-foreground">Total Tasks</div>
            <div className="text-lg font-bold text-primary">
              {projectData?.reduce((sum, project) => sum + project.totalTasks, 0) || 0}
            </div>
          </div>
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="font-medium text-foreground">Completed Tasks</div>
            <div className="text-lg font-bold text-primary">
              {projectData?.reduce((sum, project) => sum + project.completedTasks, 0) || 0}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}