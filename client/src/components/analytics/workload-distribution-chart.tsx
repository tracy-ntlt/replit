import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid } from "recharts";

interface WorkloadDistributionData {
  date: string;
  totalTasks: number;
  highPriority: number;
  mediumPriority: number;
  lowPriority: number;
}

export default function WorkloadDistributionChart() {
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

  const { data: workloadData, isLoading } = useQuery<WorkloadDistributionData[]>({
    queryKey: ["/api/analytics/workload-distribution", dateRange.start.toISOString(), dateRange.end.toISOString()],
    queryFn: async () => {
      const response = await fetch(`/api/analytics/workload-distribution?startDate=${dateRange.start.toISOString()}&endDate=${dateRange.end.toISOString()}`, {
        credentials: "include",
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch workload distribution data');
      }
      
      return response.json();
    },
  });

  // Format data for chart display
  const formattedData = useMemo(() => {
    if (!workloadData) return [];
    
    return workloadData.map(item => ({
      date: item.date ? new Date(item.date).toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric' 
      }) : 'Invalid Date',
      fullDate: item.date,
      totalTasks: item.totalTasks,
      highPriority: item.highPriority,
      mediumPriority: item.mediumPriority,
      lowPriority: item.lowPriority,
    }));
  }, [workloadData]);

  // Calculate summary statistics
  const summaryStats = useMemo(() => {
    if (!workloadData || workloadData.length === 0) {
      return { avgTotal: 0, avgHigh: 0, avgMedium: 0, avgLow: 0 };
    }

    const total = workloadData.length;
    return {
      avgTotal: (workloadData.reduce((sum, item) => sum + item.totalTasks, 0) / total).toFixed(1),
      avgHigh: (workloadData.reduce((sum, item) => sum + item.highPriority, 0) / total).toFixed(1),
      avgMedium: (workloadData.reduce((sum, item) => sum + item.mediumPriority, 0) / total).toFixed(1),
      avgLow: (workloadData.reduce((sum, item) => sum + item.lowPriority, 0) / total).toFixed(1),
    };
  }, [workloadData]);

  const chartConfig = {
    highPriority: {
      label: "High Priority",
      color: "#ef4444", // red
    },
    mediumPriority: {
      label: "Medium Priority", 
      color: "#f97316", // orange
    },
    lowPriority: {
      label: "Low Priority",
      color: "#22c55e", // green
    },
  };

  if (isLoading) {
    return (
      <Card className="gradient-card border-border">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-foreground">
            Workload Distribution Over Time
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
    <Card className="gradient-card border-border" data-testid="workload-distribution-chart">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-foreground">
            Workload Distribution Over Time
          </CardTitle>
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-32 bg-muted border-border text-foreground" data-testid="select-workload-time-range">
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
        <ChartContainer config={chartConfig} className="h-64" data-testid="workload-area-chart">
          <AreaChart data={formattedData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis 
              dataKey="date" 
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis 
              tick={{ fontSize: 12 }}
              tickLine={false}
              axisLine={false}
            />
            <ChartTooltip 
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload;
                  return (
                    <div className="bg-background border border-border rounded-lg p-3 shadow-lg">
                      <p className="font-medium mb-2">{label}</p>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded bg-red-500"></div>
                          <span className="text-sm">High Priority: {data.highPriority}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded bg-orange-500"></div>
                          <span className="text-sm">Medium Priority: {data.mediumPriority}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded bg-green-500"></div>
                          <span className="text-sm">Low Priority: {data.lowPriority}</span>
                        </div>
                        <div className="border-t pt-1 mt-2">
                          <span className="text-sm font-medium">Total: {data.totalTasks}</span>
                        </div>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Area 
              type="monotone" 
              dataKey="highPriority" 
              stackId="1"
              stroke="var(--color-highPriority)" 
              fill="var(--color-highPriority)"
              name="High Priority"
            />
            <Area 
              type="monotone" 
              dataKey="mediumPriority" 
              stackId="1"
              stroke="var(--color-mediumPriority)" 
              fill="var(--color-mediumPriority)"
              name="Medium Priority"
            />
            <Area 
              type="monotone" 
              dataKey="lowPriority" 
              stackId="1"
              stroke="var(--color-lowPriority)" 
              fill="var(--color-lowPriority)"
              name="Low Priority"
            />
          </AreaChart>
        </ChartContainer>

        {/* Summary Statistics */}
        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="font-medium text-foreground">Avg Daily Total</div>
            <div className="text-lg font-bold text-primary">
              {summaryStats.avgTotal}
            </div>
          </div>
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="font-medium text-foreground">Avg High Priority</div>
            <div className="text-lg font-bold text-red-500">
              {summaryStats.avgHigh}
            </div>
          </div>
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="font-medium text-foreground">Avg Medium Priority</div>
            <div className="text-lg font-bold text-orange-500">
              {summaryStats.avgMedium}
            </div>
          </div>
          <div className="text-center p-3 bg-muted rounded-lg">
            <div className="font-medium text-foreground">Avg Low Priority</div>
            <div className="text-lg font-bold text-green-500">
              {summaryStats.avgLow}
            </div>
          </div>
        </div>

        {/* Priority Distribution Legend */}
        <div className="mt-4 flex justify-center">
          <div className="flex items-center gap-6 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-red-500"></div>
              <span>High Priority</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-orange-500"></div>
              <span>Medium Priority</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-green-500"></div>
              <span>Low Priority</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}