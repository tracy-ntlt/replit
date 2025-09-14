import { storage } from './storage';
import type WebSocketManager from './websocketServer';
import type { 
  InsertNotification, 
  Task, 
  Project, 
  Approval, 
  User,
  WebSocketNotification 
} from '@shared/schema';

export class NotificationService {
  private wsManager: WebSocketManager;

  constructor(wsManager: WebSocketManager) {
    this.wsManager = wsManager;
  }

  // Helper method to create and broadcast notification
  private async createAndBroadcastNotification(
    notification: InsertNotification,
    targetUserId?: string,
    departmentId?: string,
    excludeUserId?: string
  ) {
    try {
      // Store notification in database
      const createdNotification = await storage.createNotification(notification);

      // Create WebSocket notification
      const wsNotification: WebSocketNotification = {
        type: 'notification',
        data: {
          id: createdNotification.id,
          type: createdNotification.type,
          title: createdNotification.title,
          message: createdNotification.message,
          relatedEntityId: createdNotification.relatedEntityId,
          relatedEntityType: createdNotification.relatedEntityType,
          metadata: createdNotification.metadata,
          createdAt: createdNotification.createdAt,
        },
        timestamp: new Date().toISOString(),
      };

      // Broadcast notification
      if (targetUserId) {
        this.wsManager.sendToUser(targetUserId, wsNotification);
      } else if (departmentId) {
        this.wsManager.sendToDepartment(departmentId, wsNotification, excludeUserId);
      }

      return createdNotification;
    } catch (error) {
      console.error('Error creating and broadcasting notification:', error);
      throw error;
    }
  }

  // Task-related notifications
  async notifyTaskAssigned(task: Task, assigneeUser: User, createdByUser: User) {
    if (task.assigneeId && task.assigneeId !== task.createdById) {
      await this.createAndBroadcastNotification({
        type: 'task_assigned',
        title: 'New Task Assigned',
        message: `You have been assigned a new task: "${task.title}" by ${createdByUser.firstName} ${createdByUser.lastName}`,
        userId: task.assigneeId,
        departmentId: task.departmentId!,
        relatedEntityId: task.id,
        relatedEntityType: 'task',
        metadata: {
          taskId: task.id,
          taskTitle: task.title,
          priority: task.priority,
          dueDate: task.dueDate,
          assignedBy: {
            id: createdByUser.id,
            name: `${createdByUser.firstName} ${createdByUser.lastName}`.trim(),
          },
        },
      }, task.assigneeId);
    }
  }

  async notifyTaskUpdated(task: Task, updatedBy: User, changes: string[]) {
    const notificationTargets = new Set<string>();
    
    // Notify assignee if not the one who updated
    if (task.assigneeId && task.assigneeId !== updatedBy.id) {
      notificationTargets.add(task.assigneeId);
    }
    
    // Notify creator if not the one who updated and different from assignee
    if (task.createdById && task.createdById !== updatedBy.id) {
      notificationTargets.add(task.createdById);
    }

    const changeDescription = changes.length > 0 ? changes.join(', ') : 'details';
    const message = `Task "${task.title}" has been updated by ${updatedBy.firstName} ${updatedBy.lastName}. Changes: ${changeDescription}`;

    for (const userId of notificationTargets) {
      await this.createAndBroadcastNotification({
        type: 'task_updated',
        title: 'Task Updated',
        message,
        userId,
        departmentId: task.departmentId!,
        relatedEntityId: task.id,
        relatedEntityType: 'task',
        metadata: {
          taskId: task.id,
          taskTitle: task.title,
          changes,
          updatedBy: {
            id: updatedBy.id,
            name: `${updatedBy.firstName} ${updatedBy.lastName}`.trim(),
          },
        },
      }, userId);
    }
  }

  async notifyTaskDeadlineApproaching(task: Task, hoursRemaining: number) {
    if (!task.assigneeId) return;

    await this.createAndBroadcastNotification({
      type: 'task_deadline_approaching',
      title: 'Task Deadline Approaching',
      message: `Task "${task.title}" is due in ${hoursRemaining} hours`,
      userId: task.assigneeId,
      departmentId: task.departmentId!,
      relatedEntityId: task.id,
      relatedEntityType: 'task',
      metadata: {
        taskId: task.id,
        taskTitle: task.title,
        dueDate: task.dueDate,
        hoursRemaining,
        priority: task.priority,
      },
    }, task.assigneeId);
  }

  async notifyTaskOverdue(task: Task) {
    if (!task.assigneeId) return;

    await this.createAndBroadcastNotification({
      type: 'task_overdue',
      title: 'Task Overdue',
      message: `Task "${task.title}" is now overdue`,
      userId: task.assigneeId,
      departmentId: task.departmentId!,
      relatedEntityId: task.id,
      relatedEntityType: 'task',
      metadata: {
        taskId: task.id,
        taskTitle: task.title,
        dueDate: task.dueDate,
        priority: task.priority,
      },
    }, task.assigneeId);

    // Also notify the creator if different from assignee
    if (task.createdById && task.createdById !== task.assigneeId) {
      await this.createAndBroadcastNotification({
        type: 'task_overdue',
        title: 'Task Overdue',
        message: `Task "${task.title}" assigned to team member is now overdue`,
        userId: task.createdById,
        departmentId: task.departmentId!,
        relatedEntityId: task.id,
        relatedEntityType: 'task',
        metadata: {
          taskId: task.id,
          taskTitle: task.title,
          dueDate: task.dueDate,
          priority: task.priority,
        },
      }, task.createdById);
    }
  }

  // Approval-related notifications
  async notifyApprovalRequested(approval: Approval, requester: User) {
    // Notify department members about new approval request
    await this.createAndBroadcastNotification({
      type: 'approval_requested',
      title: 'New Approval Request',
      message: `${requester.firstName} ${requester.lastName} has requested approval for: "${approval.title}"`,
      userId: requester.id, // This will be overridden by department broadcast
      departmentId: approval.departmentId!,
      relatedEntityId: approval.id,
      relatedEntityType: 'approval',
      metadata: {
        approvalId: approval.id,
        approvalTitle: approval.title,
        approvalType: approval.type,
        budget: approval.budget,
        requester: {
          id: requester.id,
          name: `${requester.firstName} ${requester.lastName}`.trim(),
        },
      },
    }, undefined, approval.departmentId!, requester.id);
  }

  async notifyApprovalStatusChanged(approval: Approval, approver: User) {
    // Notify the requester
    if (approval.requestedById) {
      const statusMessage = approval.status === 'approved' ? 'approved' : 'rejected';
      await this.createAndBroadcastNotification({
        type: 'approval_status_changed',
        title: `Approval ${statusMessage.charAt(0).toUpperCase() + statusMessage.slice(1)}`,
        message: `Your approval request "${approval.title}" has been ${statusMessage} by ${approver.firstName} ${approver.lastName}`,
        userId: approval.requestedById,
        departmentId: approval.departmentId!,
        relatedEntityId: approval.id,
        relatedEntityType: 'approval',
        metadata: {
          approvalId: approval.id,
          approvalTitle: approval.title,
          status: approval.status,
          approver: {
            id: approver.id,
            name: `${approver.firstName} ${approver.lastName}`.trim(),
          },
        },
      }, approval.requestedById);
    }
  }

  // Project-related notifications
  async notifyProjectUpdated(project: Project, updatedBy: User, changes: string[]) {
    const changeDescription = changes.length > 0 ? changes.join(', ') : 'details';
    const message = `Project "${project.name}" has been updated by ${updatedBy.firstName} ${updatedBy.lastName}. Changes: ${changeDescription}`;

    // Notify all department members except the one who updated
    await this.createAndBroadcastNotification({
      type: 'project_updated',
      title: 'Project Updated',
      message,
      userId: updatedBy.id, // This will be overridden by department broadcast
      departmentId: project.departmentId!,
      relatedEntityId: project.id,
      relatedEntityType: 'project',
      metadata: {
        projectId: project.id,
        projectName: project.name,
        changes,
        updatedBy: {
          id: updatedBy.id,
          name: `${updatedBy.firstName} ${updatedBy.lastName}`.trim(),
        },
      },
    }, undefined, project.departmentId!, updatedBy.id);
  }

  // Deadline monitoring service
  async checkAndNotifyDeadlines() {
    try {
      const now = new Date();
      const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      
      // Get all tasks with due dates in the next 24 hours
      const upcomingTasks = await storage.getTasksWithUpcomingDeadlines(tomorrow);
      
      for (const task of upcomingTasks) {
        const hoursRemaining = Math.ceil((new Date(task.dueDate!).getTime() - now.getTime()) / (1000 * 60 * 60));
        
        if (hoursRemaining > 0 && hoursRemaining <= 24) {
          await this.notifyTaskDeadlineApproaching(task, hoursRemaining);
        }
      }

      // Get all overdue tasks
      const overdueTasks = await storage.getOverdueTasks();
      
      for (const task of overdueTasks) {
        // Only update status if not already overdue
        if (task.status !== 'overdue') {
          await storage.updateTask(task.id, { status: 'overdue' });
          await this.notifyTaskOverdue({ ...task, status: 'overdue' });
        }
      }

    } catch (error) {
      console.error('Error checking deadlines:', error);
    }
  }

  // Utility method to send custom notifications
  async sendCustomNotification(
    userId: string,
    title: string,
    message: string,
    type: 'notification' | 'task_update' | 'deadline_alert' | 'approval_update' = 'notification',
    metadata?: any
  ) {
    const user = await storage.getUser(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const wsNotification: WebSocketNotification = {
      type,
      data: {
        title,
        message,
        metadata,
      },
      timestamp: new Date().toISOString(),
    };

    this.wsManager.sendToUser(userId, wsNotification);
  }
}