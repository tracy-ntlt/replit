import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { Search, MoreVertical, Edit, Trash2, FolderOpen, Calendar, DollarSign, Users } from "lucide-react";
import ProjectForm from "./project-form";
import type { Project } from "@shared/schema";

export default function ProjectList() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isProjectFormOpen, setIsProjectFormOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    retry: false,
  });

  const deleteProjectMutation = useMutation({
    mutationFn: async (projectId: string) => {
      await apiRequest("DELETE", `/api/projects/${projectId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Success",
        description: "Project deleted successfully",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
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
      toast({
        title: "Error",
        description: "Failed to delete project",
        variant: "destructive",
      });
    },
  });

  const updateProjectStatusMutation = useMutation({
    mutationFn: async ({ projectId, status }: { projectId: string; status: string }) => {
      await apiRequest("PATCH", `/api/projects/${projectId}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Success",
        description: "Project status updated successfully",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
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
      toast({
        title: "Error",
        description: "Failed to update project status",
        variant: "destructive",
      });
    },
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active": return "bg-green-500 bg-opacity-20 text-green-400";
      case "planning": return "bg-blue-500 bg-opacity-20 text-blue-400";
      case "completed": return "bg-purple-500 bg-opacity-20 text-purple-400";
      case "on_hold": return "bg-yellow-500 bg-opacity-20 text-yellow-400";
      default: return "bg-gray-500 bg-opacity-20 text-gray-400";
    }
  };

  const getProgressValue = (status: string) => {
    switch (status) {
      case "planning": return 10;
      case "active": return 50;
      case "completed": return 100;
      case "on_hold": return 25;
      default: return 0;
    }
  };

  const formatDate = (date: string | Date | null) => {
    if (!date) return "Not set";
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString();
  };

  const formatBudget = (budget: number | null) => {
    if (!budget) return "Not set";
    return `$${budget.toLocaleString()}`;
  };

  const handleEditProject = (project: Project) => {
    setSelectedProject(project);
    setIsProjectFormOpen(true);
  };

  const handleDeleteProject = (projectId: string) => {
    if (confirm("Are you sure you want to delete this project? This action cannot be undone.")) {
      deleteProjectMutation.mutate(projectId);
    }
  };

  const handleStatusChange = (projectId: string, status: string) => {
    updateProjectStatusMutation.mutate({ projectId, status });
  };

  const filteredProjects = projects?.filter(project => {
    const matchesSearch = !searchQuery || 
      project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (project.description && project.description.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = statusFilter === "all" || project.status === statusFilter;
    return matchesSearch && matchesStatus;
  }) || [];

  if (isLoading) {
    return (
      <div className="space-y-4" data-testid="project-list-loading">
        {[...Array(3)].map((_, i) => (
          <Card key={i} className="gradient-card border-border animate-pulse">
            <CardContent className="p-6">
              <div className="h-6 bg-muted rounded w-3/4 mb-4"></div>
              <div className="h-4 bg-muted rounded w-1/2 mb-4"></div>
              <div className="h-2 bg-muted rounded w-full mb-4"></div>
              <div className="flex space-x-2">
                <div className="h-6 bg-muted rounded w-20"></div>
                <div className="h-6 bg-muted rounded w-16"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="project-list">
      {/* Filters */}
      <Card className="gradient-card border-border">
        <CardHeader>
          <CardTitle className="text-foreground">Project Portfolio</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search projects..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-input border-border text-foreground"
                  data-testid="input-search-projects"
                />
              </div>
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter} data-testid="select-status-filter">
              <SelectTrigger className="w-[150px] bg-input border-border text-foreground">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="planning">Planning</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="on_hold">On Hold</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Project Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredProjects.length > 0 ? (
          filteredProjects.map((project) => (
            <Card 
              key={project.id} 
              className="gradient-card border-border hover:border-primary transition-colors"
              data-testid={`project-card-${project.id}`}
            >
              <CardHeader className="pb-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-3">
                    <div className="w-10 h-10 bg-primary bg-opacity-20 rounded-lg flex items-center justify-center">
                      <FolderOpen className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-foreground text-lg" data-testid={`text-project-name-${project.id}`}>
                        {project.name}
                      </h3>
                      {project.description && (
                        <p className="text-muted-foreground text-sm mt-1" data-testid={`text-project-description-${project.id}`}>
                          {project.description}
                        </p>
                      )}
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button 
                        variant="ghost" 
                        size="icon"
                        className="text-muted-foreground hover:text-foreground"
                        data-testid={`button-project-menu-${project.id}`}
                      >
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="bg-card border-border">
                      <DropdownMenuItem 
                        onClick={() => handleEditProject(project)}
                        className="text-foreground hover:bg-muted"
                        data-testid={`menu-edit-${project.id}`}
                      >
                        <Edit className="w-4 h-4 mr-2" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        onClick={() => handleStatusChange(project.id, 'active')}
                        disabled={project.status === 'active'}
                        className="text-foreground hover:bg-muted"
                        data-testid={`menu-activate-${project.id}`}
                      >
                        <Users className="w-4 h-4 mr-2" />
                        Activate
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        onClick={() => handleDeleteProject(project.id)}
                        className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
                        data-testid={`menu-delete-${project.id}`}
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Progress</span>
                    <span className="text-sm text-foreground font-medium">{getProgressValue(project.status)}%</span>
                  </div>
                  <Progress 
                    value={getProgressValue(project.status)} 
                    className="h-2"
                    data-testid={`progress-${project.id}`}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center space-x-2">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Start Date</p>
                      <p className="text-sm text-foreground" data-testid={`text-start-date-${project.id}`}>
                        {formatDate(project.startDate)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <DollarSign className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Budget</p>
                      <p className="text-sm text-foreground" data-testid={`text-budget-${project.id}`}>
                        {formatBudget(project.budget)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <Badge 
                    className={getStatusColor(project.status)}
                    data-testid={`badge-status-${project.id}`}
                  >
                    {project.status.replace('_', ' ')}
                  </Badge>
                  <div className="text-xs text-muted-foreground" data-testid={`text-end-date-${project.id}`}>
                    End: {formatDate(project.endDate)}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="col-span-full">
            <Card className="gradient-card border-border">
              <CardContent className="p-12 text-center">
                <FolderOpen className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                <div className="text-muted-foreground">
                  {searchQuery || statusFilter !== "all" 
                    ? "No projects match your filters" 
                    : "No projects found"
                  }
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      <ProjectForm 
        isOpen={isProjectFormOpen} 
        onClose={() => {
          setIsProjectFormOpen(false);
          setSelectedProject(null);
        }}
        project={selectedProject}
      />
    </div>
  );
}
