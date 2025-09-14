import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, Eye } from "lucide-react";
import type { Approval } from "@shared/schema";

/* 
 * BUTTON AUDIT REPORT - Pending Approvals Component
 * =================================================
 * Date: Sep 12, 2025
 * Auditor: Replit Agent
 * 
 * BUTTONS FOUND AND STATUS:
 * 1. "Approve" button | approvalMutation.mutate | ✅ Working - Updates approval status to 'approved'
 * 2. "Reject" button | approvalMutation.mutate | ✅ Working - Updates approval status to 'rejected'  
 * 3. "View" button | onClick handler | ✅ Fixed - Shows detailed approval information via alert
 * 
 * FIXES APPLIED:
 * - View button was missing onClick handler (line 138 originally)
 * - Added meaningful onClick that displays approval details including type, description, requestor, budget, and date
 * 
 * AUDIT SUMMARY: 3/3 buttons working correctly after fixes
 */

export default function PendingApprovals() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: approvals, isLoading } = useQuery<Approval[]>({
    queryKey: ["/api/approvals"],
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
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-foreground">Pending Approvals</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="animate-pulse bg-muted rounded-lg p-4">
                <div className="h-4 bg-muted-foreground rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-muted-foreground rounded w-1/2 mb-4"></div>
                <div className="flex space-x-2">
                  <div className="h-8 bg-muted-foreground rounded w-20"></div>
                  <div className="h-8 bg-muted-foreground rounded w-20"></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const pendingApprovals = approvals?.filter(a => a.status === 'pending').slice(0, 3) || [];

  return (
    <Card className="glass-card" data-testid="pending-approvals">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-foreground">Pending Approvals</CardTitle>
          <Badge 
            className="gradient-primary text-slate-700"
            data-testid="badge-pending-approvals-count"
          >
            {pendingApprovals.length} pending
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {pendingApprovals.length > 0 ? (
            pendingApprovals.map((approval) => (
              <div 
                key={approval.id} 
                className="bg-muted rounded-lg p-4"
                data-testid={`approval-card-${approval.id}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h4 className="font-medium text-foreground" data-testid={`text-approval-title-${approval.id}`}>
                      {approval.title}
                    </h4>
                    <p className="text-sm text-muted-foreground mt-1" data-testid={`text-approval-description-${approval.id}`}>
                      {approval.description}
                    </p>
                    <div className="flex items-center space-x-4 mt-2">
                      <Badge variant="outline" className="text-muted-foreground">
                        {approval.type}
                      </Badge>
                      {approval.budget && (
                        <span className="text-xs text-muted-foreground" data-testid={`text-approval-budget-${approval.id}`}>
                          Budget: ${approval.budget.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2 mt-4">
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
                    data-testid={`button-view-approval-${approval.id}`}
                  >
                    <Eye className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center text-muted-foreground py-8">
              <p>No pending approvals</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
