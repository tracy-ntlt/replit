import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts";
import { Download, Image, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { exportChartAsPNG, exportChartAsPDF, exportDataAsCSV, formatDataForCSV } from "@/lib/export-utils";

interface TaskCompletionData {
  date: string;
  completed: number;
  created: number;
}

export default function TaskProgressChart() {
  const [timeRange, setTimeRange] = useState("7days");
  const { toast } = useToast();

  // Calculate date range based on selection
  const dateRange = useMemo(() => {
    const end = new Date();
    const start = new Date();
    
    switch (timeRange) {
      case "7days":
        start.setTime(end.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case "30days":
        start.setTime(end.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case "90days":
        start.setTime(end.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      default:
        start.setTime(end.getTime() - 7 * 24 * 60 * 60 * 1000);
    }
    
    return { start, end };
  }, [timeRange]);

  const { data: chartData, isLoading } = useQuery<TaskCompletionData[]>({
    queryKey: ["/api/analytics/task-completion-over-time", dateRange.start.toISOString(), dateRange.end.toISOString()],
    queryFn: async () => {
      const response = await fetch(`/api/analytics/task-completion-over-time?startDate=${dateRange.start.toISOString()}&endDate=${dateRange.end.toISOString()}`, {
        credentials: "include",
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch task completion data');
      }
      
      return response.json();
    },
  });

  // Format data for chart display
  const formattedData = useMemo(() => {
    if (!chartData) return [];
    
    return chartData.map(item => ({
      date: new Date(item.date).toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric' 
      }),
      completed: item.completed,
      created: item.created,
    }));
  }, [chartData]);

  // Calculate average
  const average = useMemo(() => {
    if (!chartData || chartData.length === 0) return 0;
    const total = chartData.reduce((sum, item) => sum + item.completed, 0);
    return (total / chartData.length).toFixed(1);
  }, [chartData]);

  const chartConfig = {
    completed: {
      label: "Completed Tasks",
      color: "hsl(var(--primary))",
    },
    created: {
      label: "Created Tasks", 
      color: "hsl(var(--muted-foreground))",
    },
  };

  // Export functions
  const handleExportPNG = async () => {
    try {
      await exportChartAsPNG('task-progress-chart', 'task-completion-progress');
      toast({
        title: "Export Successful",
        description: "Chart exported as PNG",
      });
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "Failed to export chart as PNG",
        variant: "destructive",
      });
    }
  };

  const handleExportPDF = async () => {
    try {
      await exportChartAsPDF('task-progress-chart', 'task-completion-progress');
      toast({
        title: "Export Successful",
        description: "Chart exported as PDF",
      });
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "Failed to export chart as PDF",
        variant: "destructive",
      });
    }
  };

  const handleExportCSV = () => {
    try {
      if (!chartData) {
        throw new Error("No data to export");
      }
      const csvData = formatDataForCSV(chartData, 'task-completion');
      exportDataAsCSV(csvData, 'task-completion-data');
      toast({
        title: "Export Successful",
        description: "Data exported as CSV",
      });
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "Failed to export data as CSV",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <Card className="gradient-card border-border" data-testid="task-progress-chart">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold text-foreground">
              Task Completion Progress
            </CardTitle>
            <Select defaultValue="7days">
              <SelectTrigger className="w-32 bg-muted border-border text-foreground" data-testid="select-time-range">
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
          <div className="h-64 flex items-center justify-center">
            <div className="animate-pulse">
              <div className="h-4 bg-muted rounded w-48 mb-4"></div>
              <div className="space-y-3">
                <div className="h-32 bg-muted rounded"></div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="gradient-card border-border" data-testid="task-progress-chart" id="task-progress-chart">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-foreground">
            Task Completion Progress
          </CardTitle>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportPNG}
                className="h-8 w-8 p-0"
                data-testid="button-export-png"
              >
                <Image className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportPDF}
                className="h-8 w-8 p-0"
                data-testid="button-export-pdf"
              >
                <FileText className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportCSV}
                className="h-8 w-8 p-0"
                data-testid="button-export-csv"
              >
                <Download className="h-4 w-4" />
              </Button>
            </div>
            <Select value={timeRange} onValueChange={setTimeRange}>
              <SelectTrigger className="w-32 bg-muted border-border text-foreground" data-testid="select-time-range">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7days">Last 7 days</SelectItem>
                <SelectItem value="30days">Last 30 days</SelectItem>
                <SelectItem value="90days">Last 90 days</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-64" data-testid="chart-bars-container">
          <BarChart data={formattedData}>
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
              content={<ChartTooltipContent />}
              cursor={{ fill: 'rgba(0, 0, 0, 0.1)' }}
            />
            <Bar 
              dataKey="completed" 
              fill="var(--color-completed)" 
              radius={[4, 4, 0, 0]}
              name="Completed"
            />
            <Bar 
              dataKey="created" 
              fill="var(--color-created)" 
              radius={[4, 4, 0, 0]}
              name="Created"
              opacity={0.6}
            />
          </BarChart>
        </ChartContainer>
        <div className="mt-4 text-center">
          <p className="text-sm text-muted-foreground">
            Average: {average} tasks completed per day
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
