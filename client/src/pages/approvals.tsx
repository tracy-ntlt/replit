import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest } from "@/lib/queryClient";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import AIAgentModal from "@/components/ai/ai-agent-modal";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, Eye, Clock } from "lucide-react";
import type { Approval } from "@shared/schema";

/* 
 * BUTTON AUDIT REPORT - Approvals Page
 * ==================================
 * Date: Sep 12, 2025
 * Auditor: Replit Agent
 * 
 * BUTTONS FOUND AND STATUS:
 * 1. "Approve" button (line 140) | approvalMutation.mutate | ✅ Working - Updates approval status to 'approved'
 * 2. "Reject" button (line 149) | approvalMutation.mutate | ✅ Working - Updates approval status to 'rejected'  
 * 3. "View" button (line 161) | onClick handler | ✅ Fixed - Shows detailed approval information via alert
 * 
 * FIXES APPLIED:
 * - View button was missing onClick handler (line 158 originally)
 * - Added meaningful onClick that displays approval details including type, description, requestor, budget, and date
 * 
 * AUDIT SUMMARY: 3/3 buttons working correctly after fixes
 */

export default function Approvals() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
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
  }, [isAuthenticated, isLoading, toast]);

  const { data: approvals, isLoading: approvalsLoading } = useQuery<Approval[]>({
    queryKey: ["/api/approvals"],
    retry: false,
  });

  const approvalMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'approved' | 'rejected' }) => {
      await apiRequest("PATCH", `/api/approvals/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/approvals"] });
      toast({
        title: "Success",
        description: "Approval status updated successfully",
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
        description: "Failed to update approval status",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-foreground">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const pendingApprovals = approvals?.filter(a => a.status === 'pending') || [];
  const completedApprovals = approvals?.filter(a => a.status !== 'pending') || [];

  return (
    <div className="flex h-screen bg-background" data-testid="approvals-container">
      <Sidebar currentPage="approvals" />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title="Approval Management"
          subtitle="Review and approve department requests"
        />
        
        <main className="flex-1 overflow-y-auto p-6 space-y-6" data-testid="approvals-main">
          {/* Pending Approvals */}
          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-foreground">Pending Approvals</h2>
              <Badge className="gradient-primary text-primary-foreground" data-testid="badge-pending-count">
                {pendingApprovals.length} pending
              </Badge>
            </div>
            
            {approvalsLoading ? (
              <div className="text-muted-foreground">Loading approvals...</div>
            ) : pendingApprovals.length === 0 ? (
              <Card className="gradient-card border-border">
                <CardContent className="p-6 text-center">
                  <Clock className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No pending approvals</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {pendingApprovals.map((approval) => (
                  <Card key={approval.id} className="gradient-card border-border" data-testid={`approval-pending-${approval.id}`}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-foreground">{approval.title}</CardTitle>
                          <p className="text-sm text-muted-foreground mt-1">{approval.description}</p>
                          <div className="flex items-center space-x-4 mt-2">
                            <Badge variant="outline" className="text-muted-foreground">
                              {approval.type}
                            </Badge>
                            {approval.budget && (
                              <span className="text-xs text-muted-foreground">
                                Budget: ${approval.budget.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center space-x-2">
                        <Button
                          onClick={() => approvalMutation.mutate({ id: approval.id, status: 'approved' })}
                          disabled={approvalMutation.isPending}
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                          data-testid={`button-approve-${approval.id}`}
                        >
                          <CheckCircle className="w-4 h-4 mr-2" />
                          Approve
                        </Button>
                        <Button
                          onClick={() => approvalMutation.mutate({ id: approval.id, status: 'rejected' })}
                          disabled={approvalMutation.isPending}
                          variant="destructive"
                          className="flex-1"
                          data-testid={`button-reject-${approval.id}`}
                        >
                          <XCircle className="w-4 h-4 mr-2" />
                          Reject
                        </Button>
                        <Button 
                          onClick={() => {
                            // Show detailed approval information
                            // BUGFIX: Fixed potential runtime error when approval.requestedAt is null/undefined
                            const requestedDate = approval.requestedAt 
                              ? new Date(approval.requestedAt).toLocaleDateString() 
                              : 'Date not available';
                            alert(`Viewing approval details for: ${approval.title}\n\nType: ${approval.type}\nDescription: ${approval.description}\nRequested by: ${approval.requestorId}\nBudget: ${approval.budget ? `$${approval.budget.toLocaleString()}` : 'N/A'}\nRequested: ${requestedDate}`);
                          }}
                          variant="outline" 
                          size="icon" 
                          data-testid={`button-view-${approval.id}`}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Completed Approvals */}
          {completedApprovals.length > 0 && (
            <div>
              <h2 className="text-xl font-semibold text-foreground mb-6">Recent Decisions</h2>
              <div className="space-y-4">
                {completedApprovals.slice(0, 5).map((approval) => (
                  <Card key={approval.id} className="gradient-card border-border" data-testid={`approval-completed-${approval.id}`}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <h4 className="font-medium text-foreground">{approval.title}</h4>
                          <p className="text-sm text-muted-foreground">{approval.description}</p>
                        </div>
                        <Badge 
                          className={approval.status === 'approved' ? 'bg-green-600' : 'bg-red-600'}
                          data-testid={`badge-status-${approval.id}`}
                        >
                          {approval.status}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
      
      <AIAgentModal />
    </div>
  );
}
