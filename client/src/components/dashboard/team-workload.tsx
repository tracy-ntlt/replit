import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertTriangle, CheckCircle, Clock, Users } from "lucide-react";

interface TeamMember {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  profileImageUrl: string | null;
  taskCount: number;
  completedTasks: number;
  maxCapacity: number;
  availability: string;
  performanceRating: string;
  utilizationPercentage: number;
  skills: string[];
}

export default function TeamWorkload() {
  const { data: teamData, isLoading } = useQuery<TeamMember[]>({
    queryKey: ["/api/dashboard/team-workload-capacity"],
  });

  if (isLoading) {
    return (
      <Card className="gradient-card border-border">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-foreground">Team Workload</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-muted rounded-full"></div>
                  <div className="flex-1">
                    <div className="h-4 bg-muted rounded w-24 mb-1"></div>
                    <div className="h-3 bg-muted rounded w-16"></div>
                  </div>
                  <div className="w-16 h-2 bg-muted rounded-full"></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const getCapacityColor = (utilizationPercentage: number) => {
    if (utilizationPercentage <= 70) return "bg-green-500";
    if (utilizationPercentage <= 90) return "bg-yellow-500";
    return "bg-red-500";
  };

  const getCapacityStatus = (utilizationPercentage: number) => {
    if (utilizationPercentage <= 70) return { icon: CheckCircle, text: "Good", color: "text-green-600" };
    if (utilizationPercentage <= 90) return { icon: Clock, text: "High", color: "text-yellow-600" };
    return { icon: AlertTriangle, text: "Overloaded", color: "text-red-600" };
  };

  const getAvailabilityBadge = (availability: string) => {
    switch (availability) {
      case "available":
        return <Badge variant="secondary" className="bg-green-100 text-green-800">Available</Badge>;
      case "busy":
        return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">Busy</Badge>;
      case "out_of_office":
        return <Badge variant="secondary" className="bg-red-100 text-red-800">Out of Office</Badge>;
      case "part_time":
        return <Badge variant="secondary" className="bg-blue-100 text-blue-800">Part Time</Badge>;
      default:
        return <Badge variant="secondary">Unknown</Badge>;
    }
  };

  return (
    <Card className="gradient-card border-border" data-testid="team-workload">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Users className="w-5 h-5" />
            Team Workload & Capacity
          </CardTitle>
          <div className="text-sm text-muted-foreground">
            {teamData?.length || 0} members
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {teamData && teamData.length > 0 ? (
          teamData.map((member) => {
            const status = getCapacityStatus(member.utilizationPercentage);
            const StatusIcon = status.icon;
            
            return (
              <div 
                key={member.userId} 
                className={`p-4 rounded-lg border transition-all hover:shadow-sm ${
                  member.utilizationPercentage > 90 ? "border-red-200 bg-red-50/50" :
                  member.utilizationPercentage > 70 ? "border-yellow-200 bg-yellow-50/50" :
                  "border-border bg-card"
                }`}
                data-testid={`team-member-${member.userId}`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-3">
                    <Avatar className="w-10 h-10">
                      <AvatarImage 
                        src={member.profileImageUrl || undefined} 
                        alt={`${member.firstName} ${member.lastName}`} 
                      />
                      <AvatarFallback className="bg-primary text-slate-700 font-medium">
                        {member.firstName?.[0] || member.email?.[0] || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-sm font-medium text-foreground" data-testid={`text-member-name-${member.userId}`}>
                          {member.firstName && member.lastName 
                            ? `${member.firstName} ${member.lastName}`
                            : member.email || "Team Member"
                          }
                        </p>
                        {getAvailabilityBadge(member.availability)}
                      </div>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span data-testid={`text-member-tasks-${member.userId}`}>
                          {member.taskCount}/{member.maxCapacity} tasks
                        </span>
                        <span>
                          {member.completedTasks} completed
                        </span>
                        <div className="flex items-center gap-1">
                          <span>★</span>
                          <span>{parseFloat(member.performanceRating).toFixed(1)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <Tooltip>
                    <TooltipTrigger>
                      <div className={`flex items-center gap-2 px-2 py-1 rounded-md ${status.color} bg-opacity-10`}>
                        <StatusIcon className="w-4 h-4" />
                        <span className="text-xs font-medium">{status.text}</span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      Capacity utilization: {member.utilizationPercentage}%
                    </TooltipContent>
                  </Tooltip>
                </div>
                
                <div className="mb-3">
                  <div className="flex justify-between text-xs text-muted-foreground mb-1">
                    <span>Capacity Utilization</span>
                    <span>{member.utilizationPercentage}%</span>
                  </div>
                  <Progress 
                    value={member.utilizationPercentage} 
                    className="h-2"
                    data-testid={`progress-capacity-${member.userId}`}
                  />
                </div>
                
                {member.skills && member.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {member.skills.slice(0, 3).map((skill, index) => (
                      <Badge 
                        key={index} 
                        variant="outline" 
                        className="text-xs px-2 py-0"
                        data-testid={`skill-${member.userId}-${index}`}
                      >
                        {skill}
                      </Badge>
                    ))}
                    {member.skills.length > 3 && (
                      <Badge variant="outline" className="text-xs px-2 py-0">
                        +{member.skills.length - 3} more
                      </Badge>
                    )}
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="text-center text-muted-foreground py-8">
            <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No team members found</p>
            <p className="text-xs mt-2">Team members will appear here once they join your department</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
