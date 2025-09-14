import { useState, forwardRef, useImperativeHandle } from "react";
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
import { Search, Filter, MoreVertical, Edit, Trash2, CheckCircle, Clock, AlertTriangle } from "lucide-react";
import TaskForm from "./task-form";
import type { Task } from "@shared/schema";

const TaskList = forwardRef<any, {}>((props, ref) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskFormOpen, setIsTaskFormOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useImperativeHandle(ref, () => ({
    openNewTaskModal: () => {
      setSelectedTask(null);
      setIsTaskFormOpen(true);
    }
  }));

  const { data: tasks, isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
    retry: false,
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      await apiRequest("DELETE", `/api/tasks/${taskId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "Task deleted successfully",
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
        description: "Failed to delete task",
        variant: "destructive",
      });
    },
  });

  const updateTaskStatusMutation = useMutation({
    mutationFn: async ({ taskId, status }: { taskId: string; status: string }) => {
      const updateData: any = { status };
      if (status === 'completed') {
        updateData.completedAt = new Date().toISOString();
      }
      await apiRequest("PATCH", `/api/tasks/${taskId}`, updateData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: "Task status updated successfully",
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
        description: "Failed to update task status",
        variant: "destructive",
      });
    },
  });

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-500 bg-opacity-20 text-red-400";
      case "medium": return "bg-yellow-500 bg-opacity-20 text-yellow-400";
      case "low": return "bg-green-500 bg-opacity-20 text-green-400";
      default: return "bg-gray-500 bg-opacity-20 text-gray-400";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed": return "bg-green-500 bg-opacity-20 text-green-400";
      case "in_progress": return "bg-blue-500 bg-opacity-20 text-blue-400";
      case "overdue": return "bg-red-500 bg-opacity-20 text-red-400";
      default: return "bg-gray-500 bg-opacity-20 text-gray-400";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed": return CheckCircle;
      case "in_progress": return Clock;
      case "overdue": return AlertTriangle;
      default: return Clock;
    }
  };

  const getPriorityBorderClass = (priority: string) => {
    switch (priority) {
      case "high": return "task-priority-high";
      case "medium": return "task-priority-medium";
      case "low": return "task-priority-low";
      default: return "";
    }
  };

  const formatDueDate = (dueDate: string | null) => {
    if (!dueDate) return "No due date";
    const date = new Date(dueDate);
    const today = new Date();
    const diffTime = date.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return "Due today";
    if (diffDays === 1) return "Due tomorrow";
    if (diffDays === -1) return "Due yesterday";
    if (diffDays < 0) return `Overdue by ${Math.abs(diffDays)} days`;
    return `Due in ${diffDays} days`;
  };

  const handleEditTask = (task: Task) => {
    setSelectedTask(task);
    setIsTaskFormOpen(true);
  };

  const handleDeleteTask = (taskId: string) => {
    if (confirm("Are you sure you want to delete this task?")) {
      deleteTaskMutation.mutate(taskId);
    }
  };

  const handleStatusChange = (taskId: string, status: string) => {
    updateTaskStatusMutation.mutate({ taskId, status });
  };

  const filteredTasks = tasks?.filter(task => {
    const matchesSearch = !searchQuery || 
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (task.description && task.description.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = statusFilter === "all" || task.status === statusFilter;
    const matchesPriority = priorityFilter === "all" || task.priority === priorityFilter;
    return matchesSearch && matchesStatus && matchesPriority;
  }) || [];

  if (isLoading) {
    return (
      <div className="space-y-4" data-testid="task-list-loading">
        {[...Array(5)].map((_, i) => (
          <Card key={i} className="gradient-card border-border animate-pulse">
            <CardContent className="p-6">
              <div className="h-6 bg-muted rounded w-3/4 mb-4"></div>
              <div className="h-4 bg-muted rounded w-1/2 mb-2"></div>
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
    <div className="space-y-6" data-testid="task-list">
      {/* Filters */}
      <Card className="gradient-card border-border">
        <CardHeader>
          <CardTitle className="text-foreground">Task Management</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search tasks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-input border-border text-foreground"
                  data-testid="input-search-tasks"
                />
              </div>
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter} data-testid="select-status-filter">
              <SelectTrigger className="w-[150px] bg-input border-border text-foreground">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="todo">To Do</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
              </SelectContent>
            </Select>
            <Select value={priorityFilter} onValueChange={setPriorityFilter} data-testid="select-priority-filter">
              <SelectTrigger className="w-[150px] bg-input border-border text-foreground">
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priority</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Task List */}
      <div className="space-y-4">
        {filteredTasks.length > 0 ? (
          filteredTasks.map((task) => {
            const StatusIcon = getStatusIcon(task.status);
            return (
              <Card 
                key={task.id} 
                className={`gradient-card border-border ${getPriorityBorderClass(task.priority)}`}
                data-testid={`task-card-${task.id}`}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-start space-x-3">
                        <StatusIcon className="w-5 h-5 mt-1 text-muted-foreground" />
                        <div className="flex-1">
                          <h3 className="font-semibold text-foreground text-lg" data-testid={`text-task-title-${task.id}`}>
                            {task.title}
                          </h3>
                          {task.description && (
                            <p className="text-muted-foreground mt-1 text-sm" data-testid={`text-task-description-${task.id}`}>
                              {task.description}
                            </p>
                          )}
                          <div className="flex items-center space-x-4 mt-3">
                            <Badge 
                              className={getPriorityColor(task.priority)}
                              data-testid={`badge-priority-${task.id}`}
                            >
                              {task.priority} Priority
                            </Badge>
                            <Badge 
                              className={getStatusColor(task.status)}
                              data-testid={`badge-status-${task.id}`}
                            >
                              {task.status.replace('_', ' ')}
                            </Badge>
                            <span className="text-xs text-muted-foreground" data-testid={`text-due-date-${task.id}`}>
                              {/* BUGFIX: Fixed runtime error when task.dueDate is not a Date object */}
                              {formatDueDate(task.dueDate ? (
                                typeof task.dueDate === 'string' 
                                  ? task.dueDate 
                                  : (task.dueDate instanceof Date ? task.dueDate.toISOString() : task.dueDate)
                              ) : null)}
                            </span>
                            {task.assigneeId && (
                              <span className="text-xs text-muted-foreground" data-testid={`text-assignee-${task.id}`}>
                                Assigned to team member
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      {task.status !== 'completed' && (
                        <Button
                          onClick={() => handleStatusChange(task.id, 'completed')}
                          disabled={updateTaskStatusMutation.isPending}
                          size="sm"
                          className="bg-green-600 hover:bg-green-700 text-white"
                          data-testid={`button-complete-${task.id}`}
                        >
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Complete
                        </Button>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            className="text-muted-foreground hover:text-foreground"
                            data-testid={`button-task-menu-${task.id}`}
                          >
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="bg-card border-border">
                          <DropdownMenuItem 
                            onClick={() => handleEditTask(task)}
                            className="text-foreground hover:bg-muted"
                            data-testid={`menu-edit-${task.id}`}
                          >
                            <Edit className="w-4 h-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => handleStatusChange(task.id, 'in_progress')}
                            disabled={task.status === 'in_progress'}
                            className="text-foreground hover:bg-muted"
                            data-testid={`menu-start-${task.id}`}
                          >
                            <Clock className="w-4 h-4 mr-2" />
                            Start Progress
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => handleDeleteTask(task.id)}
                            className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
                            data-testid={`menu-delete-${task.id}`}
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <Card className="gradient-card border-border">
            <CardContent className="p-12 text-center">
              <div className="text-muted-foreground">
                {searchQuery || statusFilter !== "all" || priorityFilter !== "all" 
                  ? "No tasks match your filters" 
                  : "No tasks found"
                }
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <TaskForm 
        isOpen={isTaskFormOpen} 
        onClose={() => {
          setIsTaskFormOpen(false);
          setSelectedTask(null);
        }}
        task={selectedTask}
      />
    </div>
  );
});

TaskList.displayName = 'TaskList';

export default TaskList;
