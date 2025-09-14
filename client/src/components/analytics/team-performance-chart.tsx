import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";

interface TeamPerformanceData {
  userId: string;
  firstName: string;
  lastName: string;
  totalTasks: number;
  completedTasks: number;
  avgTaskDuration: number;
  onTimeDeliveryRate: number;
}

export default function TeamPerformanceChart() {
  const [timeRange, setTimeRange] = useState("30days");

  // Calculate date range based on selection
  const dateRange = useMemo(() => {
    const end = new Date();
    const start = new Date();
    
    switch (timeRange) {
      case "7days":
        start.setDate(end.getDate() - 7);
        break;
      case "30days":
        start.setDate(end.getDate() - 30);
        break;
      case "90days":
        start.setDate(end.getDate() - 90);
        break;
      default:
        start.setDate(end.getDate() - 30);
    }
    
    return { start, end };
  }, [timeRange]);

  const { data: teamData, isLoading } = useQuery<TeamPerformanceData[]>({
    queryKey: ["/api/analytics/team-performance", dateRange.start.toISOString(), dateRange.end.toISOString()],
    queryFn: async () => {
      const response = await fetch(`/api/analytics/team-performance?startDate=${dateRange.start.toISOString()}&endDate=${dateRange.end.toISOString()}`, {
        credentials: "include",
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch team performance data');
      }
      
      return response.json();
    },
  });

  // Format data for chart display
  const formattedData = useMemo(() => {
    if (!teamData) return [];
    
    return teamData.map(member => ({
      name: `${member.firstName} ${member.lastName}`.trim() || "Team Member",
      completedTasks: member.completedTasks,
      totalTasks: member.totalTasks,
      completionRate: member.totalTasks > 0 ? (member.completedTasks / member.totalTasks) * 100 : 0,
      onTimeRate: member.onTimeDeliveryRate,
      avgDuration: Number(member.avgTaskDuration.toFixed(1))
    }));
  }, [teamData]);

  const chartConfig = {
    completedTasks: {
      label: "Completed Tasks",
      color: "hsl(var(--primary))",
    },
    totalTasks: {
      label: "Total Tasks",
      color: "hsl(var(--muted-foreground))",
    },
  };

  if (isLoading) {
    return (
      <Card className="gradient-card border-border">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-foreground">
            Team Performance Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64 flex items-center justify-center">
            <div className="animate-pulse space-y-3 w-full">
              <div className="h-4 bg-muted rounded w-48"></div>
              <div className="h-32 bg-muted rounded"></div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="gradient-card border-border" data-testid="team-performance-chart">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-foreground">
            Team Performance Overview
          </CardTitle>
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-32 bg-muted border-border text-foreground" data-testid="select-performance-time-range">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7days">Last 7 days</SelectItem>
              <SelectItem value="30days">Last 30 days</SelectItem>
              <SelectItem value="90days">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-64" data-testid="team-performance-bars">
          <BarChart data={formattedData} layout="horizontal">
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
            <YAxis 
              type="category" 
              dataKey="name" 
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              width={100}
            />
            <ChartTooltip 
              content={<ChartTooltipContent />}
              cursor={{ fill: 'rgba(0, 0, 0, 0.1)' }}
            />
            <Bar 
              dataKey="completedTasks" 
              fill="var(--color-completedTasks)" 
              radius={[0, 4, 4, 0]}
              name="Completed"
            />
          </BarChart>
        </ChartContainer>
        
        {/* Performance Summary */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="font-medium text-foreground">Avg Completion Rate</div>
            <div className="text-lg font-bold text-primary">
              {formattedData.length > 0 
                ? (formattedData.reduce((sum, member) => sum + member.completionRate, 0) / formattedData.length).toFixed(1)
                : 0}%
            </div>
          </div>
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="font-medium text-foreground">Avg Task Duration</div>
            <div className="text-lg font-bold text-primary">
              {formattedData.length > 0 
                ? (formattedData.reduce((sum, member) => sum + member.avgDuration, 0) / formattedData.length).toFixed(1)
                : 0} days
            </div>
          </div>
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="font-medium text-foreground">Avg On-Time Rate</div>
            <div className="text-lg font-bold text-primary">
              {formattedData.length > 0 
                ? (formattedData.reduce((sum, member) => sum + member.onTimeRate, 0) / formattedData.length).toFixed(1)
                : 0}%
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}