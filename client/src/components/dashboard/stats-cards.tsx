import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle, Clock, AlertTriangle, BarChart3 } from "lucide-react";

interface TaskStats {
  total: number;
  completed: number;
  inProgress: number;
  overdue: number;
}

export default function StatsCards() {
  const { data: stats, isLoading } = useQuery<TaskStats>({
    queryKey: ["/api/dashboard/stats"],
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="glass-card animate-pulse">
            <CardContent className="p-6">
              <div className="h-20 bg-muted rounded"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const statsData = [
    {
      title: "Total Tasks",
      value: stats?.total || 0,
      icon: BarChart3,
      change: "+12%",
      changeText: "from last week",
      color: "text-primary",
      bgColor: "bg-primary bg-opacity-20",
      testId: "card-total-tasks"
    },
    {
      title: "Completed",
      value: stats?.completed || 0,
      icon: CheckCircle,
      change: "+8%",
      changeText: "completion rate",
      color: "text-green-500",
      bgColor: "bg-green-500 bg-opacity-20",
      testId: "card-completed-tasks"
    },
    {
      title: "In Progress",
      value: stats?.inProgress || 0,
      icon: Clock,
      change: "-3%",
      changeText: "from yesterday",
      color: "text-yellow-500",
      bgColor: "bg-yellow-500 bg-opacity-20",
      testId: "card-in-progress-tasks"
    },
    {
      title: "Overdue",
      value: stats?.overdue || 0,
      icon: AlertTriangle,
      change: "+2",
      changeText: "need attention",
      color: "text-red-500",
      bgColor: "bg-red-500 bg-opacity-20",
      testId: "card-overdue-tasks"
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" data-testid="stats-cards">
      {statsData.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.title} className="glass-card glow-soft" data-testid={stat.testId}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-muted-foreground text-sm">{stat.title}</p>
                  <p className="text-3xl font-bold text-foreground" data-testid={`text-${stat.testId}-value`}>
                    {stat.value}
                  </p>
                </div>
                <div className={`w-12 h-12 ${stat.bgColor} rounded-lg flex items-center justify-center`}>
                  <Icon className={`${stat.color} text-xl`} />
                </div>
              </div>
              <div className="mt-4 flex items-center text-sm">
                <span className="text-green-400">{stat.change}</span>
                <span className="text-muted-foreground ml-2">{stat.changeText}</span>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
