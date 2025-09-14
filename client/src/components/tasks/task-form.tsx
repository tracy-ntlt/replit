import { useState, useEffect } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest } from "@/lib/queryClient";
import { insertTaskSchema, type InsertTask, type User } from "@shared/schema";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Bot, Lightbulb } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface TaskFormProps {
  isOpen: boolean;
  onClose: () => void;
  task?: any;
}

const taskFormSchema = insertTaskSchema.extend({
  dueDate: z.date().optional(),
});

type TaskFormData = z.infer<typeof taskFormSchema>;

interface AIAnalysis {
  priority: "low" | "medium" | "high";
  estimatedDuration: number;
  recommendations: string[];
  risks: string[];
}

export default function TaskForm({ isOpen, onClose, task }: TaskFormProps) {
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: teamMembers } = useQuery<User[]>({
    queryKey: ["/api/dashboard/team-workload-capacity"],
    retry: false,
    select: (data: any) => data?.map((member: any) => ({
      id: member.userId,
      firstName: member.firstName,
      lastName: member.lastName,
    })) || [],
  });

  const form = useForm<TaskFormData>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: "",
      description: "",
      priority: "medium",
      status: "todo",
      assigneeId: "",
      dueDate: undefined,
    },
  });

  useEffect(() => {
    if (task) {
      form.reset({
        title: task.title || "",
        description: task.description || "",
        priority: task.priority || "medium",
        status: task.status || "todo",
        assigneeId: task.assigneeId || "",
        dueDate: task.dueDate ? new Date(task.dueDate) : undefined,
      });
    } else {
      form.reset({
        title: "",
        description: "",
        priority: "medium",
        status: "todo",
        assigneeId: "",
        dueDate: undefined,
      });
    }
  }, [task, form]);

  const taskMutation = useMutation({
    mutationFn: async (data: TaskFormData) => {
      const payload = {
        ...data,
        dueDate: data.dueDate?.toISOString(),
      };

      if (task) {
        await apiRequest("PATCH", `/api/tasks/${task.id}`, payload);
      } else {
        await apiRequest("POST", "/api/tasks", payload);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Success",
        description: task ? "Task updated successfully" : "Task created successfully",
      });
      onClose();
      form.reset();
      setAiAnalysis(null);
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
        description: task ? "Failed to update task" : "Failed to create task",
        variant: "destructive",
      });
    },
  });

  const handleAIAnalysis = async () => {
    const description = form.getValues("description");
    if (!description || !description.trim()) {
      toast({
        title: "Error",
        description: "Please enter a task description first",
        variant: "destructive",
      });
      return;
    }

    setIsAnalyzing(true);
    try {
      const response = await apiRequest("POST", "/api/ai/analyze-task", { description });
      const analysis = await response.json();
      setAiAnalysis(analysis);
      
      // Auto-apply AI suggestions
      form.setValue("priority", analysis.priority);
      
      toast({
        title: "AI Analysis Complete",
        description: "Task has been analyzed and suggestions applied",
      });
    } catch (error) {
      if (isUnauthorizedError(error as Error)) {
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
        description: "Failed to analyze task",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const onSubmit = (data: TaskFormData) => {
    taskMutation.mutate(data);
  };

  const handleClose = () => {
    onClose();
    form.reset();
    setAiAnalysis(null);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) handleClose(); }}>
      <DialogContent className="max-w-2xl glass-modal" data-testid="form-new-task">
        <DialogHeader>
          <DialogTitle className="text-foreground">
            {task ? "Edit Task" : "Create New Task"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 gap-6">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-foreground">Task Title</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Enter task title..."
                        className="bg-input border-border text-foreground"
                        data-testid="input-task-title"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-foreground">Description</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe the task in detail..."
                        className="bg-input border-border text-foreground"
                        rows={4}
                        data-testid="textarea-task-description"
                        {...field}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex items-center space-x-4">
                <Button
                  type="button"
                  onClick={handleAIAnalysis}
                  disabled={isAnalyzing}
                  className="gradient-primary text-slate-700"
                  data-testid="button-ai-analyze"
                >
                  <Bot className="w-4 h-4 mr-2" />
                  {isAnalyzing ? "Analyzing..." : "AI Analysis"}
                </Button>
                <span className="text-sm text-muted-foreground">
                  Get AI recommendations for priority and duration
                </span>
              </div>

              {aiAnalysis && (
                <Card className="bg-muted border-border" data-testid="ai-analysis-card">
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-2 mb-3">
                      <Lightbulb className="w-5 h-5 text-primary" />
                      <h4 className="font-medium text-foreground">AI Recommendations</h4>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div>
                        <span className="font-medium text-foreground">Suggested Priority: </span>
                        <span className={`px-2 py-1 text-xs rounded-full ${
                          aiAnalysis.priority === "high" ? "bg-red-500 bg-opacity-20 text-red-400" :
                          aiAnalysis.priority === "medium" ? "bg-yellow-500 bg-opacity-20 text-yellow-400" :
                          "bg-green-500 bg-opacity-20 text-green-400"
                        }`}>
                          {aiAnalysis.priority}
                        </span>
                      </div>
                      <div>
                        <span className="font-medium text-foreground">Estimated Duration: </span>
                        <span className="text-muted-foreground">{aiAnalysis.estimatedDuration} hours</span>
                      </div>
                      {aiAnalysis.recommendations.length > 0 && (
                        <div>
                          <span className="font-medium text-foreground block mb-1">Suggestions:</span>
                          <ul className="text-muted-foreground space-y-1">
                            {aiAnalysis.recommendations.slice(0, 3).map((rec, i) => (
                              <li key={i}>• {rec}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-foreground">Priority</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value} data-testid="select-task-priority">
                        <FormControl>
                          <SelectTrigger className="bg-input border-border text-foreground">
                            <SelectValue placeholder="Select priority" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-foreground">Status</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value} data-testid="select-task-status">
                        <FormControl>
                          <SelectTrigger className="bg-input border-border text-foreground">
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="todo">To Do</SelectItem>
                          <SelectItem value="in_progress">In Progress</SelectItem>
                          <SelectItem value="completed">Completed</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="assigneeId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-foreground">Assignee</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || undefined} data-testid="select-task-assignee">
                        <FormControl>
                          <SelectTrigger className="bg-input border-border text-foreground">
                            <SelectValue placeholder="Select team member" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="">Unassigned</SelectItem>
                          {teamMembers?.map((member) => (
                            <SelectItem key={member.id} value={member.id}>
                              {member.firstName && member.lastName 
                                ? `${member.firstName} ${member.lastName}`
                                : "Team Member"
                              }
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="dueDate"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel className="text-foreground">Due Date</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              className={cn(
                                "bg-input border-border text-foreground justify-start text-left font-normal",
                                !field.value && "text-muted-foreground"
                              )}
                              data-testid="button-select-due-date"
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {field.value ? format(field.value, "PPP") : "Pick a date"}
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0 bg-card border-border" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
                            disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <div className="flex justify-end space-x-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                data-testid="button-cancel-task"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={taskMutation.isPending}
                className="gradient-primary text-primary-foreground"
                data-testid="button-save-task"
              >
                {taskMutation.isPending ? "Saving..." : task ? "Update Task" : "Create Task"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
