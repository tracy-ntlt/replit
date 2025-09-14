import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { aiService } from "./aiService";
import WebSocketManager from "./websocketServer";
import { NotificationService } from "./notificationService";
import { 
  insertTaskSchema, 
  insertProjectSchema, 
  insertApprovalSchema,
  updateTaskSchema,
  updateProjectSchema,
  updateApprovalSchema,
  updateUserSchema,
  insertUserSkillSchema,
  updateUserSkillSchema,
  insertUserPerformanceMetricSchema,
  insertConversationSchema,
  insertChatMessageSchema,
  updateConversationSchema
} from "@shared/schema";
import { z } from "zod";

// Global instances for WebSocket and notification services
let wsManager: WebSocketManager;
let notificationService: NotificationService;

// Helper functions for authorization checks
async function verifyTaskOwnership(taskId: string, departmentId: string): Promise<boolean> {
  const task = await storage.getTasksByDepartment(departmentId);
  return task.some(t => t.id === taskId);
}

async function verifyProjectOwnership(projectId: string, departmentId: string): Promise<boolean> {
  const projects = await storage.getProjectsByDepartment(departmentId);
  return projects.some(p => p.id === projectId);
}

async function verifyApprovalOwnership(approvalId: string, departmentId: string): Promise<boolean> {
  const approvals = await storage.getApprovalsByDepartment(departmentId);
  return approvals.some(a => a.id === approvalId);
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Dashboard stats
  app.get('/api/dashboard/stats', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const stats = await storage.getTaskStats(user.departmentId);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  // Team workload
  app.get('/api/dashboard/team-workload', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const workload = await storage.getTeamWorkload(user.departmentId);
      res.json(workload);
    } catch (error) {
      console.error("Error fetching team workload:", error);
      res.status(500).json({ message: "Failed to fetch team workload" });
    }
  });

  // Analytics endpoints
  app.get('/api/analytics/task-completion-over-time', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const { startDate, endDate } = req.query;
      
      // Default to last 30 days if no dates provided
      const end = endDate ? new Date(endDate as string) : new Date();
      const start = startDate ? new Date(startDate as string) : new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
      
      // Validate dates to prevent Invalid Date issues
      if (isNaN(end.getTime()) || isNaN(start.getTime())) {
        return res.status(400).json({ message: "Invalid date parameters" });
      }

      const data = await storage.getTaskCompletionOverTime(user.departmentId, start, end);
      res.json(data);
    } catch (error) {
      console.error("Error fetching task completion over time:", error);
      res.status(500).json({ message: "Failed to fetch task completion data" });
    }
  });

  app.get('/api/analytics/team-performance', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const { startDate, endDate } = req.query;
      
      // Default to last 30 days if no dates provided
      const end = endDate ? new Date(endDate as string) : new Date();
      const start = startDate ? new Date(startDate as string) : new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
      
      // Validate dates to prevent Invalid Date issues
      if (isNaN(end.getTime()) || isNaN(start.getTime())) {
        return res.status(400).json({ message: "Invalid date parameters" });
      }

      const data = await storage.getTeamPerformanceMetrics(user.departmentId, start, end);
      res.json(data);
    } catch (error) {
      console.error("Error fetching team performance:", error);
      res.status(500).json({ message: "Failed to fetch team performance data" });
    }
  });

  app.get('/api/analytics/project-progress', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const data = await storage.getProjectProgressAnalytics(user.departmentId);
      res.json(data);
    } catch (error) {
      console.error("Error fetching project progress:", error);
      res.status(500).json({ message: "Failed to fetch project progress data" });
    }
  });

  app.get('/api/analytics/workload-distribution', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const { startDate, endDate } = req.query;
      
      // Default to last 30 days if no dates provided
      const end = endDate ? new Date(endDate as string) : new Date();
      const start = startDate ? new Date(startDate as string) : new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
      
      // Validate dates to prevent Invalid Date issues
      if (isNaN(end.getTime()) || isNaN(start.getTime())) {
        return res.status(400).json({ message: "Invalid date parameters" });
      }

      const data = await storage.getWorkloadDistributionOverTime(user.departmentId, start, end);
      res.json(data);
    } catch (error) {
      console.error("Error fetching workload distribution:", error);
      res.status(500).json({ message: "Failed to fetch workload distribution data" });
    }
  });

  // Tasks
  app.get('/api/tasks', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const tasks = await storage.getTasksByDepartment(user.departmentId);
      res.json(tasks);
    } catch (error) {
      console.error("Error fetching tasks:", error);
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  app.post('/api/tasks', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const taskData = insertTaskSchema.parse({
        ...req.body,
        createdById: userId,
        departmentId: user.departmentId,
      });

      const task = await storage.createTask(taskData);

      // Trigger notification if task is assigned to someone
      if (notificationService && task.assigneeId && task.assigneeId !== userId) {
        try {
          const assigneeUser = await storage.getUser(task.assigneeId);
          if (assigneeUser) {
            await notificationService.notifyTaskAssigned(task, assigneeUser, user);
          }
        } catch (notifError) {
          console.error("Error sending task assignment notification:", notifError);
        }
      }

      res.json(task);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid task data", errors: error.errors });
      }
      console.error("Error creating task:", error);
      res.status(500).json({ message: "Failed to create task" });
    }
  });

  app.patch('/api/tasks/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      // Verify task belongs to user's department
      const hasAccess = await verifyTaskOwnership(id, user.departmentId);
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied: Task not found in your department" });
      }

      // Get original task for comparison
      const originalTasks = await storage.getTasksByDepartment(user.departmentId);
      const originalTask = originalTasks.find(t => t.id === id);
      if (!originalTask) {
        return res.status(404).json({ message: "Task not found" });
      }

      const updateData = updateTaskSchema.parse(req.body);
      const task = await storage.updateTask(id, updateData);

      // Trigger notifications if task was updated by notification service
      if (notificationService) {
        try {
          const changes: string[] = [];
          if (updateData.status && updateData.status !== originalTask.status) {
            changes.push(`status to ${updateData.status}`);
          }
          if (updateData.priority && updateData.priority !== originalTask.priority) {
            changes.push(`priority to ${updateData.priority}`);
          }
          if (updateData.assigneeId && updateData.assigneeId !== originalTask.assigneeId) {
            changes.push('assignee');
            // Notify new assignee if task was reassigned
            if (updateData.assigneeId !== userId) {
              const assigneeUser = await storage.getUser(updateData.assigneeId);
              if (assigneeUser) {
                await notificationService.notifyTaskAssigned(task, assigneeUser, user);
              }
            }
          }
          if (updateData.dueDate && updateData.dueDate !== originalTask.dueDate) {
            changes.push('due date');
          }

          if (changes.length > 0) {
            await notificationService.notifyTaskUpdated(task, user, changes);
          }
        } catch (notifError) {
          console.error("Error sending task update notification:", notifError);
        }
      }

      res.json(task);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid task data", errors: error.errors });
      }
      console.error("Error updating task:", error);
      res.status(500).json({ message: "Failed to update task" });
    }
  });

  app.delete('/api/tasks/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      // Verify task belongs to user's department
      const hasAccess = await verifyTaskOwnership(id, user.departmentId);
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied: Task not found in your department" });
      }

      await storage.deleteTask(id);
      res.json({ message: "Task deleted successfully" });
    } catch (error) {
      console.error("Error deleting task:", error);
      res.status(500).json({ message: "Failed to delete task" });
    }
  });

  // Projects
  app.get('/api/projects', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const projects = await storage.getProjectsByDepartment(user.departmentId);
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.post('/api/projects', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const projectData = insertProjectSchema.parse({
        ...req.body,
        managerId: userId,
        departmentId: user.departmentId,
      });

      const project = await storage.createProject(projectData);
      res.json(project);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid project data", errors: error.errors });
      }
      console.error("Error creating project:", error);
      res.status(500).json({ message: "Failed to create project" });
    }
  });

  app.patch('/api/projects/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      // Verify project belongs to user's department
      const hasAccess = await verifyProjectOwnership(id, user.departmentId);
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied: Project not found in your department" });
      }

      const updateData = updateProjectSchema.parse(req.body);
      const project = await storage.updateProject(id, updateData);
      res.json(project);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid project data", errors: error.errors });
      }
      console.error("Error updating project:", error);
      res.status(500).json({ message: "Failed to update project" });
    }
  });

  app.delete('/api/projects/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      // Verify project belongs to user's department
      const hasAccess = await verifyProjectOwnership(id, user.departmentId);
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied: Project not found in your department" });
      }

      await storage.deleteProject(id);
      res.json({ message: "Project deleted successfully" });
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  // Approvals
  app.get('/api/approvals', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const approvals = await storage.getApprovalsByDepartment(user.departmentId);
      res.json(approvals);
    } catch (error) {
      console.error("Error fetching approvals:", error);
      res.status(500).json({ message: "Failed to fetch approvals" });
    }
  });

  app.post('/api/approvals', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const approvalData = insertApprovalSchema.parse({
        ...req.body,
        requestedById: userId,
        departmentId: user.departmentId,
      });

      const approval = await storage.createApproval(approvalData);

      // Trigger notification for new approval request
      if (notificationService) {
        try {
          await notificationService.notifyApprovalRequested(approval, user);
        } catch (notifError) {
          console.error("Error sending approval request notification:", notifError);
        }
      }

      res.json(approval);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid approval data", errors: error.errors });
      }
      console.error("Error creating approval:", error);
      res.status(500).json({ message: "Failed to create approval" });
    }
  });

  app.patch('/api/approvals/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      // Verify approval belongs to user's department
      const hasAccess = await verifyApprovalOwnership(id, user.departmentId);
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied: Approval not found in your department" });
      }

      const updateData = updateApprovalSchema.parse(req.body);

      if (updateData.status === 'approved') {
        updateData.approvedAt = new Date();
        updateData.approverId = userId;
      }

      const approval = await storage.updateApproval(id, updateData);

      // Trigger notification for approval status change
      if (notificationService && updateData.status && (updateData.status === 'approved' || updateData.status === 'rejected')) {
        try {
          await notificationService.notifyApprovalStatusChanged(approval, user);
        } catch (notifError) {
          console.error("Error sending approval status notification:", notifError);
        }
      }

      res.json(approval);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid approval data", errors: error.errors });
      }
      console.error("Error updating approval:", error);
      res.status(500).json({ message: "Failed to update approval" });
    }
  });

  app.delete('/api/approvals/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      // Verify approval belongs to user's department
      const hasAccess = await verifyApprovalOwnership(id, user.departmentId);
      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied: Approval not found in your department" });
      }

      await storage.deleteApproval(id);
      res.json({ message: "Approval deleted successfully" });
    } catch (error) {
      console.error("Error deleting approval:", error);
      res.status(500).json({ message: "Failed to delete approval" });
    }
  });

  // AI endpoints
  app.post('/api/ai/analyze-task', isAuthenticated, async (req: any, res) => {
    try {
      const { description, projectContext } = req.body;
      
      if (!description) {
        return res.status(400).json({ message: "Task description is required" });
      }

      const analysis = await aiService.analyzeTaskFromDescription(description, projectContext);
      res.json(analysis);
    } catch (error) {
      console.error("Error analyzing task:", error);
      res.status(500).json({ message: "Failed to analyze task" });
    }
  });

  app.post('/api/ai/analyze-workload', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const [teamData, tasks] = await Promise.all([
        storage.getTeamWorkload(user.departmentId),
        storage.getTasksByDepartment(user.departmentId)
      ]);

      // Transform teamData to match AI service expected format
      const transformedTeamData = teamData.map(member => ({
        userId: member.userId,
        name: `${member.firstName} ${member.lastName}`.trim() || 'Team Member',
        taskCount: member.taskCount,
        completedTasks: member.completedTasks,
      }));

      const analysis = await aiService.analyzeTeamWorkload(transformedTeamData, tasks);
      res.json(analysis);
    } catch (error) {
      console.error("Error analyzing workload:", error);
      res.status(500).json({ message: "Failed to analyze workload" });
    }
  });

  app.post('/api/ai/generate-tasks', isAuthenticated, async (req: any, res) => {
    try {
      const { idea, departmentContext } = req.body;
      
      if (!idea) {
        return res.status(400).json({ message: "Project idea is required" });
      }

      const tasks = await aiService.generateTasksFromProjectIdea(idea, departmentContext);
      res.json(tasks);
    } catch (error) {
      console.error("Error generating tasks:", error);
      res.status(500).json({ message: "Failed to generate tasks" });
    }
  });

  app.get('/api/ai/resource-recommendations', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const [teamData, tasks] = await Promise.all([
        storage.getTeamWorkload(user.departmentId),
        storage.getTasksByDepartment(user.departmentId)
      ]);

      // Transform teamData to match AI service expected format
      const transformedTeamData = teamData.map(member => ({
        userId: member.userId,
        firstName: member.firstName,
        lastName: member.lastName,
        taskCount: member.taskCount,
        completedTasks: member.completedTasks,
      }));

      // Transform tasks to match AI service expected format
      const transformedTasks = tasks.map(task => ({
        id: task.id,
        title: task.title,
        priority: task.priority,
        status: task.status,
        assigneeId: task.assigneeId,
        dueDate: task.dueDate,
        estimatedDuration: task.estimatedDuration,
      }));

      const analysis = await aiService.analyzeResourceAllocation(
        transformedTeamData, 
        transformedTasks, 
        'Engineering Department'
      );
      res.json(analysis);
    } catch (error) {
      console.error("Error analyzing resource allocation:", error);
      res.status(500).json({ message: "Failed to analyze resource allocation" });
    }
  });

  app.get('/api/ai/risk-analysis', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const [teamData, tasks, projects] = await Promise.all([
        storage.getTeamWorkload(user.departmentId),
        storage.getTasksByDepartment(user.departmentId),
        storage.getProjectsByDepartment(user.departmentId)
      ]);

      // Transform teamData to match AI service expected format
      const transformedTeamData = teamData.map(member => ({
        userId: member.userId,
        firstName: member.firstName,
        lastName: member.lastName,
        taskCount: member.taskCount,
        completedTasks: member.completedTasks,
      }));

      // Transform tasks to match AI service expected format
      const transformedTasks = tasks.map(task => ({
        id: task.id,
        title: task.title,
        priority: task.priority,
        status: task.status,
        assigneeId: task.assigneeId,
        dueDate: task.dueDate,
        estimatedDuration: task.estimatedDuration,
        dependencies: [], // Could be extended in future
      }));

      // Transform projects to match AI service expected format
      const transformedProjects = projects.map(project => ({
        id: project.id,
        name: project.name,
        status: project.status,
        startDate: project.startDate,
        endDate: project.endDate,
      }));

      const analysis = await aiService.detectProjectRisks(
        transformedTeamData, 
        transformedTasks,
        transformedProjects
      );

      // Send critical risk notifications if needed
      if (notificationService && analysis.overallRiskScore > 75) {
        try {
          for (const criticalAction of analysis.criticalActions.slice(0, 2)) { // Limit to prevent spam
            await notificationService.sendCustomNotification(
              userId,
              'Critical Project Risk Detected',
              `AI has detected a critical risk: ${criticalAction}. Overall risk score: ${analysis.overallRiskScore}/100`,
              'deadline_alert',
              {
                riskScore: analysis.overallRiskScore,
                criticalAction,
                analysisId: `risk_${Date.now()}`
              }
            );
          }
        } catch (notifError) {
          console.error("Error sending risk notification:", notifError);
        }
      }

      res.json(analysis);
    } catch (error) {
      console.error("Error analyzing project risks:", error);
      res.status(500).json({ message: "Failed to analyze project risks" });
    }
  });

  // Profile Management endpoints
  app.get('/api/profiles', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const profiles = await storage.getTeamWorkloadWithCapacity(user.departmentId);
      res.json(profiles);
    } catch (error) {
      console.error("Error fetching team profiles:", error);
      res.status(500).json({ message: "Failed to fetch team profiles" });
    }
  });

  app.get('/api/profiles/:targetUserId', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { targetUserId } = req.params;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      // Verify target user is in same department
      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser || targetUser.departmentId !== user.departmentId) {
        return res.status(404).json({ message: "User not found in your department" });
      }

      const profileData = await storage.getUserWithSkillsAndMetrics(targetUserId);
      if (!profileData) {
        return res.status(404).json({ message: "User profile not found" });
      }

      res.json(profileData);
    } catch (error) {
      console.error("Error fetching user profile:", error);
      res.status(500).json({ message: "Failed to fetch user profile" });
    }
  });

  app.patch('/api/profiles/:targetUserId', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { targetUserId } = req.params;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      // Verify target user is in same department
      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser || targetUser.departmentId !== user.departmentId) {
        return res.status(404).json({ message: "User not found in your department" });
      }

      // Only head managers or the user themselves can update profiles
      if (user.role !== 'head_manager' && userId !== targetUserId) {
        return res.status(403).json({ message: "Insufficient permissions to update profile" });
      }

      const updateData = updateUserSchema.parse(req.body);
      const updatedUser = await storage.updateUserProfile(targetUserId, updateData);

      res.json(updatedUser);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid profile data", errors: error.errors });
      }
      console.error("Error updating user profile:", error);
      res.status(500).json({ message: "Failed to update user profile" });
    }
  });

  app.get('/api/profiles/:targetUserId/performance', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { targetUserId } = req.params;
      const { startDate, endDate } = req.query;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      // Verify target user is in same department
      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser || targetUser.departmentId !== user.departmentId) {
        return res.status(404).json({ message: "User not found in your department" });
      }

      const start = startDate ? new Date(startDate as string) : undefined;
      const end = endDate ? new Date(endDate as string) : undefined;

      const performanceMetrics = await storage.getUserPerformanceMetrics(targetUserId, start, end);
      res.json(performanceMetrics);
    } catch (error) {
      console.error("Error fetching performance metrics:", error);
      res.status(500).json({ message: "Failed to fetch performance metrics" });
    }
  });

  // User skills management
  app.post('/api/profiles/:targetUserId/skills', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { targetUserId } = req.params;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      // Verify target user is in same department  
      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser || targetUser.departmentId !== user.departmentId) {
        return res.status(404).json({ message: "User not found in your department" });
      }

      // Only head managers or the user themselves can manage skills
      if (user.role !== 'head_manager' && userId !== targetUserId) {
        return res.status(403).json({ message: "Insufficient permissions to manage skills" });
      }

      const skillData = insertUserSkillSchema.parse({
        ...req.body,
        userId: targetUserId,
      });

      const skill = await storage.createUserSkill(skillData);
      res.json(skill);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid skill data", errors: error.errors });
      }
      console.error("Error creating user skill:", error);
      res.status(500).json({ message: "Failed to create user skill" });
    }
  });

  app.patch('/api/profiles/:targetUserId/skills/:skillId', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { targetUserId, skillId } = req.params;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      // Verify target user is in same department
      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser || targetUser.departmentId !== user.departmentId) {
        return res.status(404).json({ message: "User not found in your department" });
      }

      // Only head managers or the user themselves can manage skills
      if (user.role !== 'head_manager' && userId !== targetUserId) {
        return res.status(403).json({ message: "Insufficient permissions to manage skills" });
      }

      const updateData = updateUserSkillSchema.parse(req.body);
      const skill = await storage.updateUserSkill(skillId, updateData);
      res.json(skill);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid skill data", errors: error.errors });
      }
      console.error("Error updating user skill:", error);
      res.status(500).json({ message: "Failed to update user skill" });
    }
  });

  app.delete('/api/profiles/:targetUserId/skills/:skillId', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { targetUserId, skillId } = req.params;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      // Verify target user is in same department
      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser || targetUser.departmentId !== user.departmentId) {
        return res.status(404).json({ message: "User not found in your department" });
      }

      // Only head managers or the user themselves can manage skills
      if (user.role !== 'head_manager' && userId !== targetUserId) {
        return res.status(403).json({ message: "Insufficient permissions to manage skills" });
      }

      await storage.deleteUserSkill(skillId);
      res.json({ message: "Skill deleted successfully" });
    } catch (error) {
      console.error("Error deleting user skill:", error);
      res.status(500).json({ message: "Failed to delete user skill" });
    }
  });

  // Enhanced team workload endpoint with capacity management
  app.get('/api/dashboard/team-workload-capacity', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      const workload = await storage.getTeamWorkloadWithCapacity(user.departmentId);
      res.json(workload);
    } catch (error) {
      console.error("Error fetching team workload with capacity:", error);
      res.status(500).json({ message: "Failed to fetch team workload with capacity" });
    }
  });

  // Notification endpoints
  app.get('/api/notifications', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const notifications = await storage.getNotificationsByUser(userId);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  app.get('/api/notifications/unread', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const notifications = await storage.getUnreadNotificationsByUser(userId);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching unread notifications:", error);
      res.status(500).json({ message: "Failed to fetch unread notifications" });
    }
  });

  app.patch('/api/notifications/:id/read', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const notification = await storage.markNotificationAsRead(id);
      res.json(notification);
    } catch (error) {
      console.error("Error marking notification as read:", error);
      res.status(500).json({ message: "Failed to mark notification as read" });
    }
  });

  app.patch('/api/notifications/read-all', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      await storage.markAllNotificationsAsRead(userId);
      res.json({ message: "All notifications marked as read" });
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
      res.status(500).json({ message: "Failed to mark all notifications as read" });
    }
  });

  // Chat conversation endpoints
  app.post('/api/chat/conversations', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.departmentId) {
        return res.status(400).json({ message: "User not associated with a department" });
      }

      // Validate request body
      const conversationData = insertConversationSchema.parse({
        ...req.body,
        userId,
        departmentId: user.departmentId
      });

      const conversation = await storage.createConversation(conversationData);
      res.json(conversation);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid conversation data", errors: error.errors });
      }
      console.error("Error creating conversation:", error);
      res.status(500).json({ message: "Failed to create conversation" });
    }
  });

  app.get('/api/chat/conversations', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const conversations = await storage.getConversationsByUser(userId);
      res.json(conversations);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ message: "Failed to fetch conversations" });
    }
  });

  app.get('/api/chat/conversations/active', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const activeConversation = await storage.getActiveConversation(userId);
      res.json(activeConversation || null);
    } catch (error) {
      console.error("Error fetching active conversation:", error);
      res.status(500).json({ message: "Failed to fetch active conversation" });
    }
  });

  app.patch('/api/chat/conversations/:id/activate', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      
      // Verify conversation belongs to user
      const conversation = await storage.getConversation(id);
      if (!conversation || conversation.userId !== userId) {
        return res.status(404).json({ message: "Conversation not found" });
      }

      await storage.setActiveConversation(userId, id);
      const updatedConversation = await storage.getConversation(id);
      res.json(updatedConversation);
    } catch (error) {
      console.error("Error activating conversation:", error);
      res.status(500).json({ message: "Failed to activate conversation" });
    }
  });

  app.patch('/api/chat/conversations/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      
      // Verify conversation belongs to user
      const conversation = await storage.getConversation(id);
      if (!conversation || conversation.userId !== userId) {
        return res.status(404).json({ message: "Conversation not found" });
      }

      const updates = updateConversationSchema.parse(req.body);
      const updatedConversation = await storage.updateConversation(id, updates);
      res.json(updatedConversation);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid conversation update data", errors: error.errors });
      }
      console.error("Error updating conversation:", error);
      res.status(500).json({ message: "Failed to update conversation" });
    }
  });

  app.delete('/api/chat/conversations/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      
      // Verify conversation belongs to user
      const conversation = await storage.getConversation(id);
      if (!conversation || conversation.userId !== userId) {
        return res.status(404).json({ message: "Conversation not found" });
      }

      await storage.deleteConversation(id);
      res.json({ message: "Conversation deleted successfully" });
    } catch (error) {
      console.error("Error deleting conversation:", error);
      res.status(500).json({ message: "Failed to delete conversation" });
    }
  });

  // Chat message endpoints
  app.post('/api/chat/conversations/:conversationId/messages', isAuthenticated, async (req: any, res) => {
    try {
      const { conversationId } = req.params;
      const userId = req.user.claims.sub;
      
      // Verify conversation belongs to user
      const conversation = await storage.getConversation(conversationId);
      if (!conversation || conversation.userId !== userId) {
        return res.status(404).json({ message: "Conversation not found" });
      }

      const messageData = insertChatMessageSchema.parse({
        ...req.body,
        conversationId
      });

      const message = await storage.createChatMessage(messageData);
      res.json(message);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid message data", errors: error.errors });
      }
      console.error("Error creating chat message:", error);
      res.status(500).json({ message: "Failed to create chat message" });
    }
  });

  app.get('/api/chat/conversations/:conversationId/messages', isAuthenticated, async (req: any, res) => {
    try {
      const { conversationId } = req.params;
      const userId = req.user.claims.sub;
      
      // Verify conversation belongs to user
      const conversation = await storage.getConversation(conversationId);
      if (!conversation || conversation.userId !== userId) {
        return res.status(404).json({ message: "Conversation not found" });
      }

      const messages = await storage.getMessagesByConversation(conversationId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching chat messages:", error);
      res.status(500).json({ message: "Failed to fetch chat messages" });
    }
  });

  const httpServer = createServer(app);
  
  // Initialize WebSocket server and notification service
  wsManager = new WebSocketManager(httpServer);
  notificationService = new NotificationService(wsManager);

  // Set up deadline monitoring
  const checkDeadlines = () => {
    if (notificationService) {
      notificationService.checkAndNotifyDeadlines().catch(console.error);
    }
  };
  
  // Check deadlines every 30 minutes
  setInterval(checkDeadlines, 30 * 60 * 1000);
  
  // Initial deadline check after 1 minute
  setTimeout(checkDeadlines, 60 * 1000);

  return httpServer;
}
