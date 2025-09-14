import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Bot, Send, Lightbulb, AlertCircle, Users, TrendingUp, Plus, History, MessageSquare, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import type { Conversation, ChatMessage } from "@shared/schema";

interface AIAnalysisResult {
  priority: "low" | "medium" | "high";
  estimatedDuration: number;
  dependencies: string[];
  risks: string[];
  recommendations: string[];
}

interface WorkloadAnalysisResult {
  overloadedMembers: Array<{
    userId: string;
    name: string;
    currentLoad: number;
    suggestedReduction: number;
  }>;
  underutilizedMembers: Array<{
    userId: string;
    name: string;
    capacity: number;
  }>;
  criticalTasks: string[];
  recommendations: string[];
}

interface ResourceAllocationResult {
  optimalAssignments: Array<{
    taskId: string;
    taskTitle: string;
    currentAssignee?: string;
    suggestedAssignee: string;
    reason: string;
    confidenceScore: number;
  }>;
  redistributionSuggestions: Array<{
    fromUserId: string;
    fromUserName: string;
    toUserId: string;
    toUserName: string;
    taskIds: string[];
    expectedImpact: string;
  }>;
  capacityInsights: Array<{
    userId: string;
    userName: string;
    currentUtilization: number;
    optimalUtilization: number;
    recommendations: string[];
  }>;
  priorityAdjustments: Array<{
    taskId: string;
    taskTitle: string;
    currentPriority: string;
    suggestedPriority: string;
    rationale: string;
  }>;
}

interface RiskDetectionResult {
  timelineRisks: Array<{
    type: "deadline_conflict" | "resource_bottleneck" | "dependency_chain";
    severity: "low" | "medium" | "high" | "critical";
    title: string;
    description: string;
    affectedTasks: string[];
    affectedMembers: string[];
    estimatedImpact: string;
    mitigationSteps: string[];
    riskScore: number;
  }>;
  resourceRisks: Array<{
    type: "overallocation" | "skill_gap" | "single_point_failure";
    severity: "low" | "medium" | "high" | "critical";
    title: string;
    description: string;
    affectedMembers: string[];
    recommendations: string[];
    riskScore: number;
  }>;
  overallRiskScore: number;
  criticalActions: string[];
  emergencyRecommendations: string[];
}

export default function AIAgentModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"chat" | "analyze" | "workload" | "generate" | "resources" | "risks">("chat");
  const [userInput, setUserInput] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [projectIdea, setProjectIdea] = useState("");
  const [currentConversation, setCurrentConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const { toast } = useToast();

  // Fetch conversations for chat history
  const conversationsQuery = useQuery<Conversation[]>({
    queryKey: ["/api/chat/conversations"],
    enabled: isOpen
  });

  // Fetch active conversation on modal open
  const activeConversationQuery = useQuery<Conversation | null>({
    queryKey: ["/api/chat/conversations/active"],
    enabled: isOpen
  });

  // Fetch messages for current conversation
  const messagesQuery = useQuery<ChatMessage[]>({
    queryKey: ["/api/chat/conversations", currentConversation?.id, "messages"],
    enabled: !!currentConversation?.id
  });

  // Load active conversation and messages when modal opens
  useEffect(() => {
    if (isOpen && activeConversationQuery.data) {
      setCurrentConversation(activeConversationQuery.data);
    }
  }, [isOpen, activeConversationQuery.data]);

  // Load messages when conversation changes
  useEffect(() => {
    if (messagesQuery.data) {
      setMessages(messagesQuery.data);
    } else {
      setMessages([]);
    }
  }, [messagesQuery.data]);

  useEffect(() => {
    const handleOpenAIAgent = () => {
      setIsOpen(true);
    };

    window.addEventListener('openAIAgent', handleOpenAIAgent);
    return () => window.removeEventListener('openAIAgent', handleOpenAIAgent);
  }, []);

  // Create new conversation mutation
  const createConversationMutation = useMutation({
    mutationFn: async (title: string) => {
      const response = await apiRequest("POST", "/api/chat/conversations", { title });
      return await response.json();
    },
    onSuccess: (conversation: Conversation) => {
      setCurrentConversation(conversation);
      setMessages([]);
      queryClient.invalidateQueries({ queryKey: ["/api/chat/conversations"] });
      toast({
        title: "New Chat Started",
        description: "Ready for a fresh conversation!"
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
        description: "Failed to create new conversation",
        variant: "destructive",
      });
    },
  });

  // Send chat message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async ({ conversationId, content }: { conversationId: string; content: string }) => {
      const response = await apiRequest("POST", `/api/chat/conversations/${conversationId}/messages`, {
        role: "user",
        content
      });
      return await response.json();
    },
    onSuccess: (message: ChatMessage) => {
      // Add user message to local state
      setMessages(prev => [...prev, message]);
      
      // Simulate AI response after a short delay
      setTimeout(() => {
        const aiResponse = "I understand your request. Based on the current team workload and project priorities, here are my suggestions for optimizing your department's efficiency...";
        
        // Add AI response to local state first
        const aiMessage: ChatMessage = {
          id: `temp-${Date.now()}`,
          conversationId: message.conversationId,
          role: "ai",
          content: aiResponse,
          createdAt: new Date(),
          metadata: null
        };
        setMessages(prev => [...prev, aiMessage]);
        
        // Save AI response to database
        apiRequest("POST", `/api/chat/conversations/${message.conversationId}/messages`, {
          role: "ai",
          content: aiResponse
        }).then(() => {
          queryClient.invalidateQueries({ queryKey: ["/api/chat/conversations", message.conversationId, "messages"] });
        });
      }, 1000);
      
      queryClient.invalidateQueries({ queryKey: ["/api/chat/conversations"] });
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
        description: "Failed to send message",
        variant: "destructive",
      });
    },
  });

  // Activate conversation mutation
  const activateConversationMutation = useMutation({
    mutationFn: async (conversationId: string) => {
      const response = await apiRequest("PATCH", `/api/chat/conversations/${conversationId}/activate`, {});
      return await response.json();
    },
    onSuccess: (conversation: Conversation) => {
      setCurrentConversation(conversation);
      queryClient.invalidateQueries({ queryKey: ["/api/chat/conversations/active"] });
      queryClient.invalidateQueries({ queryKey: ["/api/chat/conversations", conversation.id, "messages"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to load conversation",
        variant: "destructive",
      });
    },
  });

  // Delete conversation mutation
  const deleteConversationMutation = useMutation({
    mutationFn: async (conversationId: string) => {
      await apiRequest("DELETE", `/api/chat/conversations/${conversationId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/chat/conversations"] });
      toast({
        title: "Conversation Deleted",
        description: "Chat history has been removed"
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to delete conversation",
        variant: "destructive",
      });
    },
  });

  // Handle new chat creation
  const handleNewChat = () => {
    const title = `Chat ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString().slice(0, 5)}`;
    createConversationMutation.mutate(title);
  };

  // Handle chat message submission
  const handleSubmitChat = async () => {
    if (!userInput.trim()) return;
    
    // If no current conversation, create one first
    if (!currentConversation) {
      const title = `Chat ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString().slice(0, 5)}`;
      try {
        const response = await apiRequest("POST", "/api/chat/conversations", { title });
        const newConversation = await response.json();
        setCurrentConversation(newConversation);
        
        // Now send the message
        sendMessageMutation.mutate({
          conversationId: newConversation.id,
          content: userInput
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to create conversation",
          variant: "destructive",
        });
        return;
      }
    } else {
      sendMessageMutation.mutate({
        conversationId: currentConversation.id,
        content: userInput
      });
    }
    
    setUserInput("");
  };

  // Handle conversation selection from history
  const handleSelectConversation = (conversation: Conversation) => {
    activateConversationMutation.mutate(conversation.id);
    setShowHistory(false);
  };

  // Handle conversation deletion
  const handleDeleteConversation = (conversationId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteConversationMutation.mutate(conversationId);
  };

  // Helper function to format dates
  const formatDate = (dateInput: string | Date | null) => {
    if (!dateInput) return "Unknown";
    
    const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 1) return "Today";
    if (diffDays === 2) return "Yesterday";
    if (diffDays <= 7) return `${diffDays - 1} days ago`;
    return date.toLocaleDateString();
  };

  const conversations = conversationsQuery.data ?? [];

  const taskAnalysisMutation = useMutation({
    mutationFn: async (description: string) => {
      const response = await apiRequest("POST", "/api/ai/analyze-task", { description });
      return await response.json();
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
        description: "Failed to analyze task",
        variant: "destructive",
      });
    },
  });

  const workloadAnalysisMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/ai/analyze-workload", {});
      return await response.json();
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
        description: "Failed to analyze workload",
        variant: "destructive",
      });
    },
  });

  const taskGenerationMutation = useMutation({
    mutationFn: async (idea: string) => {
      const response = await apiRequest("POST", "/api/ai/generate-tasks", { 
        idea, 
        departmentContext: "Engineering Department" 
      });
      return await response.json();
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
        description: "Failed to generate tasks",
        variant: "destructive",
      });
    },
  });

  const resourceAnalysisMutation = useMutation({
    mutationFn: async () => {
      // BUGFIX: Removed empty body object from GET request to prevent "Request with GET/HEAD method cannot have body" error
      const response = await apiRequest("GET", "/api/ai/resource-recommendations");
      return await response.json();
    },
    onSuccess: () => {
      toast({
        title: "Resource Analysis Complete",
        description: "AI has analyzed your team's resource allocation and provided recommendations.",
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
        description: "Failed to analyze resource allocation",
        variant: "destructive",
      });
    },
  });

  const riskAnalysisMutation = useMutation({
    mutationFn: async () => {
      // BUGFIX: Removed empty body object from GET request to prevent "Request with GET/HEAD method cannot have body" error  
      const response = await apiRequest("GET", "/api/ai/risk-analysis");
      return await response.json();
    },
    onSuccess: (data: RiskDetectionResult) => {
      if (data.overallRiskScore > 50) {
        toast({
          title: "Project Risks Detected",
          description: `Overall risk score: ${data.overallRiskScore}/100. Review recommendations below.`,
          variant: data.overallRiskScore > 75 ? "destructive" : "default",
        });
      } else {
        toast({
          title: "Risk Analysis Complete",
          description: "Your project appears to be on track with low risk factors.",
        });
      }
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
        description: "Failed to analyze project risks",
        variant: "destructive",
      });
    },
  });


  const handleAnalyzeTask = () => {
    if (taskDescription.trim()) {
      taskAnalysisMutation.mutate(taskDescription);
    }
  };

  const handleAnalyzeWorkload = () => {
    workloadAnalysisMutation.mutate();
  };

  const handleGenerateTasks = () => {
    if (projectIdea.trim()) {
      taskGenerationMutation.mutate(projectIdea);
    }
  };

  const handleAnalyzeResources = () => {
    resourceAnalysisMutation.mutate();
  };

  const handleAnalyzeRisks = () => {
    riskAnalysisMutation.mutate();
  };

  const handleKeyPress = (e: React.KeyboardEvent, action: () => void) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      action();
    }
  };

  const taskAnalysis = taskAnalysisMutation.data as AIAnalysisResult | undefined;
  const workloadAnalysis = workloadAnalysisMutation.data as WorkloadAnalysisResult | undefined;
  const generatedTasks = taskGenerationMutation.data as Array<any> | undefined;
  const resourceAnalysis = resourceAnalysisMutation.data as ResourceAllocationResult | undefined;
  const riskAnalysis = riskAnalysisMutation.data as RiskDetectionResult | undefined;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="max-w-4xl max-h-[80vh] glass-modal" data-testid="ai-agent-modal">
        <DialogHeader className="border-b border-border pb-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 gradient-primary rounded-lg flex items-center justify-center">
              <Bot className="text-slate-700" />
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold text-foreground">AI Task Assistant</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                Analyze workload and get smart suggestions
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Tab Navigation */}
        <div className="flex space-x-4 border-b border-border pb-2" data-testid="ai-tabs">
          <Button
            variant={activeTab === "chat" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("chat")}
            data-testid="tab-chat"
          >
            Chat
          </Button>
          <Button
            variant={activeTab === "analyze" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("analyze")}
            data-testid="tab-analyze"
          >
            Analyze Task
          </Button>
          <Button
            variant={activeTab === "workload" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("workload")}
            data-testid="tab-workload"
          >
            Team Workload
          </Button>
          <Button
            variant={activeTab === "generate" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("generate")}
            data-testid="tab-generate"
          >
            Generate Tasks
          </Button>
          <Button
            variant={activeTab === "resources" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("resources")}
            data-testid="tab-resources"
          >
            Resource Allocation
          </Button>
          <Button
            variant={activeTab === "risks" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("risks")}
            data-testid="tab-risks"
          >
            Risk Analysis
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto min-h-96">
          {/* Chat Tab */}
          {activeTab === "chat" && (
            <div className="flex h-96" data-testid="chat-tab">
              {/* Chat History Sidebar */}
              {showHistory && (
                <div className="w-80 border-r border-border bg-muted/30 flex flex-col">
                  <div className="p-4 border-b border-border flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <History className="w-4 h-4 text-slate-700" />
                      <span className="font-medium text-foreground">Chat History</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowHistory(false)}
                      data-testid="button-close-history"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                  </div>
                  
                  <ScrollArea className="flex-1 p-2">
                    {conversationsQuery.isLoading ? (
                      <div className="p-4 text-center text-muted-foreground">Loading conversations...</div>
                    ) : conversations.length === 0 ? (
                      <div className="p-4 text-center text-muted-foreground">No conversations yet</div>
                    ) : (
                      <div className="space-y-2">
                        {conversations.map((conversation) => (
                          <Card
                            key={conversation.id}
                            className={`cursor-pointer transition-colors hover:bg-accent/50 ${
                              currentConversation?.id === conversation.id ? "bg-accent border-primary" : ""
                            }`}
                            onClick={() => handleSelectConversation(conversation)}
                            data-testid={`conversation-${conversation.id}`}
                          >
                            <CardContent className="p-3">
                              <div className="flex items-start justify-between">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center space-x-2 mb-1">
                                    <MessageSquare className="w-3 h-3 text-slate-700 flex-shrink-0" />
                                    <span className="text-xs font-medium text-foreground truncate">
                                      {conversation.title}
                                    </span>
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    {formatDate(conversation.updatedAt)}
                                  </p>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="opacity-0 group-hover:opacity-100 hover:text-red-500 h-6 w-6 p-0"
                                  onClick={(e) => handleDeleteConversation(conversation.id, e)}
                                  data-testid={`button-delete-${conversation.id}`}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </Button>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </div>
              )}

              {/* Main Chat Area */}
              <div className="flex-1 flex flex-col">
                {/* Chat Header */}
                <div className="p-4 border-b border-border flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    {!showHistory && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowHistory(true)}
                        data-testid="button-show-history"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    )}
                    <div className="flex items-center space-x-2">
                      <Bot className="w-5 h-5 text-slate-700" />
                      <span className="font-medium text-foreground">AI Assistant</span>
                    </div>
                    {currentConversation && (
                      <span className="text-xs text-muted-foreground">
                        • {currentConversation.title}
                      </span>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleNewChat}
                    disabled={createConversationMutation.isPending}
                    className="flex items-center space-x-2 text-slate-700 hover:bg-accent"
                    data-testid="button-new-chat"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Chat</span>
                  </Button>
                </div>

                {/* Messages Area */}
                <ScrollArea className="flex-1 p-4">
                  {messagesQuery.isLoading ? (
                    <div className="flex items-center justify-center h-32">
                      <div className="text-muted-foreground">Loading messages...</div>
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex items-center justify-center h-32">
                      <div className="text-center space-y-2">
                        <Bot className="w-8 h-8 mx-auto text-slate-700" />
                        <p className="text-muted-foreground">
                          {currentConversation ? "Start a conversation!" : "Create a new chat to get started"}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {messages.map((message, index) => (
                        <div key={message.id || index} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                          <Card className={`max-w-xs ${message.role === "user" ? "gradient-primary" : "bg-muted"}`}>
                            <CardContent className="p-3">
                              <div className="flex items-start space-x-3">
                                {message.role === "ai" && (
                                  <div className="w-6 h-6 gradient-primary rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                                    <Bot className="text-slate-700 text-xs" />
                                  </div>
                                )}
                                <p className={`text-sm whitespace-pre-line ${message.role === "user" ? "text-slate-700" : "text-foreground"}`}>
                                  {message.content}
                                </p>
                              </div>
                            </CardContent>
                          </Card>
                        </div>
                      ))}
                      {sendMessageMutation.isPending && (
                        <div className="flex justify-start">
                          <Card className="bg-muted">
                            <CardContent className="p-3">
                              <div className="flex items-start space-x-3">
                                <div className="w-6 h-6 gradient-primary rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                                  <Bot className="text-slate-700 text-xs" />
                                </div>
                                <p className="text-sm text-muted-foreground">Thinking...</p>
                              </div>
                            </CardContent>
                          </Card>
                        </div>
                      )}
                    </div>
                  )}
                </ScrollArea>

                {/* Chat Input */}
                <div className="p-4 border-t border-border">
                  <div className="flex space-x-2">
                    <Input
                      value={userInput}
                      onChange={(e) => setUserInput(e.target.value)}
                      onKeyPress={(e) => handleKeyPress(e, handleSubmitChat)}
                      placeholder="Ask me about task prioritization, resource allocation, or project planning..."
                      className="flex-1 bg-input border-border text-foreground"
                      disabled={sendMessageMutation.isPending}
                      data-testid="input-chat"
                    />
                    <Button
                      onClick={handleSubmitChat}
                      disabled={!userInput.trim() || sendMessageMutation.isPending}
                      className="gradient-primary text-slate-700"
                      data-testid="button-send-chat"
                    >
                      <Send className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Analyze Task Tab */}
          {activeTab === "analyze" && (
            <div className="space-y-4" data-testid="analyze-tab">
              <div>
                <label className="text-sm font-medium text-foreground mb-2 block">Task Description</label>
                <Textarea
                  value={taskDescription}
                  onChange={(e) => setTaskDescription(e.target.value)}
                  placeholder="Describe the task you want to analyze..."
                  className="bg-input border-border text-foreground"
                  rows={4}
                  data-testid="textarea-task-description"
                />
              </div>

              <Button
                onClick={handleAnalyzeTask}
                disabled={!taskDescription.trim() || taskAnalysisMutation.isPending}
                className="gradient-primary text-primary-foreground"
                data-testid="button-analyze-task"
              >
                <Lightbulb className="w-4 h-4 mr-2" />
                {taskAnalysisMutation.isPending ? "Analyzing..." : "Analyze Task"}
              </Button>

              {taskAnalysis && (
                <Card className="bg-muted border-border" data-testid="task-analysis-result">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-medium text-foreground">Priority:</span>
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        taskAnalysis.priority === "high" ? "bg-red-500 bg-opacity-20 text-red-400" :
                        taskAnalysis.priority === "medium" ? "bg-yellow-500 bg-opacity-20 text-yellow-400" :
                        "bg-green-500 bg-opacity-20 text-green-400"
                      }`}>
                        {taskAnalysis.priority}
                      </span>
                    </div>
                    <div>
                      <span className="text-sm font-medium text-foreground">Estimated Duration:</span>
                      <span className="text-sm text-muted-foreground ml-2">{taskAnalysis.estimatedDuration} hours</span>
                    </div>
                    {taskAnalysis.recommendations.length > 0 && (
                      <div>
                        <span className="text-sm font-medium text-foreground block mb-1">Recommendations:</span>
                        <ul className="text-sm text-muted-foreground space-y-1">
                          {taskAnalysis.recommendations.map((rec, i) => (
                            <li key={i}>• {rec}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Team Workload Tab */}
          {activeTab === "workload" && (
            <div className="space-y-4" data-testid="workload-tab">
              <Button
                onClick={handleAnalyzeWorkload}
                disabled={workloadAnalysisMutation.isPending}
                className="gradient-primary text-primary-foreground"
                data-testid="button-analyze-workload"
              >
                <Users className="w-4 h-4 mr-2" />
                {workloadAnalysisMutation.isPending ? "Analyzing..." : "Analyze Team Workload"}
              </Button>

              {workloadAnalysis && (
                <div className="space-y-4" data-testid="workload-analysis-result">
                  {workloadAnalysis.overloadedMembers.length > 0 && (
                    <Card className="bg-muted border-border">
                      <CardContent className="p-4">
                        <div className="flex items-center space-x-2 mb-3">
                          <AlertCircle className="w-5 h-5 text-red-400" />
                          <h4 className="font-medium text-foreground">Overloaded Team Members</h4>
                        </div>
                        <div className="space-y-2">
                          {workloadAnalysis.overloadedMembers.map((member, i) => (
                            <div key={i} className="text-sm text-muted-foreground">
                              • {member.name}: {member.currentLoad} tasks (reduce by {member.suggestedReduction})
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {workloadAnalysis.recommendations.length > 0 && (
                    <Card className="bg-muted border-border">
                      <CardContent className="p-4">
                        <div className="flex items-center space-x-2 mb-3">
                          <TrendingUp className="w-5 h-5 text-primary" />
                          <h4 className="font-medium text-foreground">AI Recommendations</h4>
                        </div>
                        <div className="space-y-1">
                          {workloadAnalysis.recommendations.map((rec, i) => (
                            <div key={i} className="text-sm text-muted-foreground">• {rec}</div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Generate Tasks Tab */}
          {activeTab === "generate" && (
            <div className="space-y-4" data-testid="generate-tab">
              <div>
                <label className="text-sm font-medium text-foreground mb-2 block">Project Idea</label>
                <Textarea
                  value={projectIdea}
                  onChange={(e) => setProjectIdea(e.target.value)}
                  placeholder="Describe your project idea and I'll break it down into actionable tasks..."
                  className="bg-input border-border text-foreground"
                  rows={4}
                  data-testid="textarea-project-idea"
                />
              </div>

              <Button
                onClick={handleGenerateTasks}
                disabled={!projectIdea.trim() || taskGenerationMutation.isPending}
                className="gradient-primary text-primary-foreground"
                data-testid="button-generate-tasks"
              >
                <Lightbulb className="w-4 h-4 mr-2" />
                {taskGenerationMutation.isPending ? "Generating..." : "Generate Tasks"}
              </Button>

              {generatedTasks && generatedTasks.length > 0 && (
                <div className="space-y-3" data-testid="generated-tasks-result">
                  <h4 className="font-medium text-foreground">Generated Tasks:</h4>
                  {generatedTasks.map((task, i) => (
                    <Card key={i} className="bg-muted border-border">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h5 className="font-medium text-foreground">{task.title}</h5>
                            <p className="text-sm text-muted-foreground mt-1">{task.description}</p>
                            <div className="flex items-center space-x-4 mt-2">
                              <span className={`px-2 py-1 text-xs rounded-full ${
                                task.priority === "high" ? "bg-red-500 bg-opacity-20 text-red-400" :
                                task.priority === "medium" ? "bg-yellow-500 bg-opacity-20 text-yellow-400" :
                                "bg-green-500 bg-opacity-20 text-green-400"
                              }`}>
                                {task.priority}
                              </span>
                              <span className="text-xs text-muted-foreground">{task.estimatedDuration}h</span>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Resource Allocation Tab */}
          {activeTab === "resources" && (
            <div className="space-y-4" data-testid="resources-tab">
              <Button
                onClick={handleAnalyzeResources}
                disabled={resourceAnalysisMutation.isPending}
                className="gradient-primary text-primary-foreground"
                data-testid="button-analyze-resources"
              >
                <Users className="w-4 h-4 mr-2" />
                {resourceAnalysisMutation.isPending ? "Analyzing..." : "Analyze Resource Allocation"}
              </Button>

              {resourceAnalysis && (
                <div className="space-y-4" data-testid="resource-analysis-result">
                  {/* Optimal Assignments */}
                  {resourceAnalysis.optimalAssignments.length > 0 && (
                    <Card className="bg-muted border-border">
                      <CardContent className="p-4">
                        <div className="flex items-center space-x-2 mb-3">
                          <TrendingUp className="w-5 h-5 text-primary" />
                          <h4 className="font-medium text-foreground">Optimal Task Assignments</h4>
                        </div>
                        <div className="space-y-3">
                          {resourceAnalysis.optimalAssignments.slice(0, 5).map((assignment, i) => (
                            <div key={i} className="bg-background p-3 rounded border">
                              <div className="flex justify-between items-start">
                                <div className="flex-1">
                                  <h5 className="font-medium text-foreground">{assignment.taskTitle}</h5>
                                  <p className="text-sm text-muted-foreground mt-1">
                                    {assignment.currentAssignee ? `From: ${assignment.currentAssignee} → ` : ''}
                                    To: {assignment.suggestedAssignee}
                                  </p>
                                  <p className="text-xs text-muted-foreground mt-1">{assignment.reason}</p>
                                </div>
                                <span className="px-2 py-1 text-xs rounded-full bg-primary bg-opacity-20 text-primary">
                                  {assignment.confidenceScore}% confidence
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Redistribution Suggestions */}
                  {resourceAnalysis.redistributionSuggestions.length > 0 && (
                    <Card className="bg-muted border-border">
                      <CardContent className="p-4">
                        <div className="flex items-center space-x-2 mb-3">
                          <Users className="w-5 h-5 text-blue-400" />
                          <h4 className="font-medium text-foreground">Workload Redistribution</h4>
                        </div>
                        <div className="space-y-2">
                          {resourceAnalysis.redistributionSuggestions.map((suggestion, i) => (
                            <div key={i} className="text-sm bg-background p-3 rounded border">
                              <p className="text-foreground">
                                Move {suggestion.taskIds.length} task(s) from <strong>{suggestion.fromUserName}</strong> to <strong>{suggestion.toUserName}</strong>
                              </p>
                              <p className="text-muted-foreground text-xs mt-1">Expected impact: {suggestion.expectedImpact}</p>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Capacity Insights */}
                  {resourceAnalysis.capacityInsights.length > 0 && (
                    <Card className="bg-muted border-border">
                      <CardContent className="p-4">
                        <div className="flex items-center space-x-2 mb-3">
                          <TrendingUp className="w-5 h-5 text-green-400" />
                          <h4 className="font-medium text-foreground">Team Capacity Insights</h4>
                        </div>
                        <div className="space-y-2">
                          {resourceAnalysis.capacityInsights.map((insight, i) => (
                            <div key={i} className="text-sm bg-background p-3 rounded border">
                              <div className="flex justify-between items-center mb-1">
                                <span className="font-medium text-foreground">{insight.userName}</span>
                                <span className="text-muted-foreground">
                                  {insight.currentUtilization}% → {insight.optimalUtilization}%
                                </span>
                              </div>
                              <div className="space-y-1">
                                {insight.recommendations.map((rec, j) => (
                                  <p key={j} className="text-muted-foreground text-xs">• {rec}</p>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Risk Analysis Tab */}
          {activeTab === "risks" && (
            <div className="space-y-4" data-testid="risks-tab">
              <Button
                onClick={handleAnalyzeRisks}
                disabled={riskAnalysisMutation.isPending}
                className="gradient-primary text-primary-foreground"
                data-testid="button-analyze-risks"
              >
                <AlertCircle className="w-4 h-4 mr-2" />
                {riskAnalysisMutation.isPending ? "Analyzing..." : "Analyze Project Risks"}
              </Button>

              {riskAnalysis && (
                <div className="space-y-4" data-testid="risk-analysis-result">
                  {/* Overall Risk Score */}
                  <Card className="bg-muted border-border">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium text-foreground">Overall Risk Score</h4>
                        <div className="flex items-center space-x-2">
                          <span className={`px-3 py-1 text-sm rounded-full ${
                            riskAnalysis.overallRiskScore > 75 ? "bg-red-500 bg-opacity-20 text-red-400" :
                            riskAnalysis.overallRiskScore > 50 ? "bg-yellow-500 bg-opacity-20 text-yellow-400" :
                            "bg-green-500 bg-opacity-20 text-green-400"
                          }`}>
                            {riskAnalysis.overallRiskScore}/100
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Timeline Risks */}
                  {riskAnalysis.timelineRisks.length > 0 && (
                    <Card className="bg-muted border-border">
                      <CardContent className="p-4">
                        <div className="flex items-center space-x-2 mb-3">
                          <AlertCircle className="w-5 h-5 text-orange-400" />
                          <h4 className="font-medium text-foreground">Timeline Risks</h4>
                        </div>
                        <div className="space-y-3">
                          {riskAnalysis.timelineRisks.map((risk, i) => (
                            <div key={i} className="bg-background p-3 rounded border">
                              <div className="flex justify-between items-start mb-2">
                                <h5 className="font-medium text-foreground">{risk.title}</h5>
                                <span className={`px-2 py-1 text-xs rounded-full ${
                                  risk.severity === "critical" ? "bg-red-500 bg-opacity-20 text-red-400" :
                                  risk.severity === "high" ? "bg-orange-500 bg-opacity-20 text-orange-400" :
                                  risk.severity === "medium" ? "bg-yellow-500 bg-opacity-20 text-yellow-400" :
                                  "bg-green-500 bg-opacity-20 text-green-400"
                                }`}>
                                  {risk.severity}
                                </span>
                              </div>
                              <p className="text-sm text-muted-foreground mb-2">{risk.description}</p>
                              <p className="text-xs text-muted-foreground mb-2">Impact: {risk.estimatedImpact}</p>
                              {risk.mitigationSteps.length > 0 && (
                                <div>
                                  <p className="text-xs font-medium text-foreground mb-1">Mitigation Steps:</p>
                                  {risk.mitigationSteps.map((step, j) => (
                                    <p key={j} className="text-xs text-muted-foreground">• {step}</p>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Resource Risks */}
                  {riskAnalysis.resourceRisks.length > 0 && (
                    <Card className="bg-muted border-border">
                      <CardContent className="p-4">
                        <div className="flex items-center space-x-2 mb-3">
                          <Users className="w-5 h-5 text-red-400" />
                          <h4 className="font-medium text-foreground">Resource Risks</h4>
                        </div>
                        <div className="space-y-3">
                          {riskAnalysis.resourceRisks.map((risk, i) => (
                            <div key={i} className="bg-background p-3 rounded border">
                              <div className="flex justify-between items-start mb-2">
                                <h5 className="font-medium text-foreground">{risk.title}</h5>
                                <span className={`px-2 py-1 text-xs rounded-full ${
                                  risk.severity === "critical" ? "bg-red-500 bg-opacity-20 text-red-400" :
                                  risk.severity === "high" ? "bg-orange-500 bg-opacity-20 text-orange-400" :
                                  risk.severity === "medium" ? "bg-yellow-500 bg-opacity-20 text-yellow-400" :
                                  "bg-green-500 bg-opacity-20 text-green-400"
                                }`}>
                                  {risk.severity}
                                </span>
                              </div>
                              <p className="text-sm text-muted-foreground mb-2">{risk.description}</p>
                              {risk.recommendations.length > 0 && (
                                <div>
                                  <p className="text-xs font-medium text-foreground mb-1">Recommendations:</p>
                                  {risk.recommendations.map((rec, j) => (
                                    <p key={j} className="text-xs text-muted-foreground">• {rec}</p>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Critical Actions */}
                  {riskAnalysis.criticalActions.length > 0 && (
                    <Card className="bg-red-500 bg-opacity-10 border-red-500 border-opacity-20">
                      <CardContent className="p-4">
                        <div className="flex items-center space-x-2 mb-3">
                          <AlertCircle className="w-5 h-5 text-red-400" />
                          <h4 className="font-medium text-red-400">Critical Actions Required</h4>
                        </div>
                        <div className="space-y-1">
                          {riskAnalysis.criticalActions.map((action, i) => (
                            <p key={i} className="text-sm text-red-300">• {action}</p>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
