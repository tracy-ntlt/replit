import {
  users,
  departments,
  tasks,
  projects,
  approvals,
  notifications,
  sessions,
  userSkills,
  userPerformanceMetrics,
  conversations,
  chatMessages,
  type User,
  type UpsertUser,
  type Department,
  type InsertDepartment,
  type Task,
  type InsertTask,
  type Project,
  type InsertProject,
  type Approval,
  type InsertApproval,
  type Notification,
  type InsertNotification,
  type UserSkill,
  type InsertUserSkill,
  type UpdateUserSkill,
  type UserPerformanceMetric,
  type InsertUserPerformanceMetric,
  type UpdateUser,
  type Conversation,
  type InsertConversation,
  type UpdateConversation,
  type ChatMessage,
  type InsertChatMessage,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, count, sql, lt, gte, avg, sum } from "drizzle-orm";

export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  
  // Department operations
  getDepartmentsByHeadManager(headManagerId: string): Promise<Department[]>;
  createDepartment(department: InsertDepartment): Promise<Department>;
  
  // Task operations
  getTasksByDepartment(departmentId: string): Promise<Task[]>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: string, task: Partial<InsertTask>): Promise<Task>;
  deleteTask(id: string): Promise<void>;
  getTaskStats(departmentId: string): Promise<{
    total: number;
    completed: number;
    inProgress: number;
    overdue: number;
  }>;
  
  // Project operations
  getProjectsByDepartment(departmentId: string): Promise<Project[]>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: string, project: Partial<InsertProject>): Promise<Project>;
  deleteProject(id: string): Promise<void>;
  
  // Approval operations
  getApprovalsByDepartment(departmentId: string): Promise<Approval[]>;
  createApproval(approval: InsertApproval): Promise<Approval>;
  updateApproval(id: string, approval: Partial<InsertApproval>): Promise<Approval>;
  deleteApproval(id: string): Promise<void>;
  
  // Analytics
  getTeamWorkload(departmentId: string): Promise<Array<{
    userId: string;
    firstName: string;
    lastName: string;
    taskCount: number;
    completedTasks: number;
  }>>;
  
  // Notification operations
  createNotification(notification: InsertNotification): Promise<Notification>;
  getNotificationsByUser(userId: string): Promise<Notification[]>;
  getUnreadNotificationsByUser(userId: string): Promise<Notification[]>;
  markNotificationAsRead(id: string): Promise<Notification>;
  markAllNotificationsAsRead(userId: string): Promise<void>;
  deleteNotification(id: string): Promise<void>;
  
  // Session operations (for WebSocket authentication)
  getSessionBySessionId(sessionId: string): Promise<any>;
  
  // Deadline monitoring
  getTasksWithUpcomingDeadlines(beforeDate: Date): Promise<Task[]>;
  getOverdueTasks(): Promise<Task[]>;
  
  // Analytics endpoints
  getTaskCompletionOverTime(departmentId: string, startDate: Date, endDate: Date): Promise<Array<{
    date: string;
    completed: number;
    created: number;
  }>>;
  getTeamPerformanceMetrics(departmentId: string, startDate: Date, endDate: Date): Promise<Array<{
    userId: string;
    firstName: string;
    lastName: string;
    totalTasks: number;
    completedTasks: number;
    avgTaskDuration: number;
    onTimeDeliveryRate: number;
  }>>;
  getProjectProgressAnalytics(departmentId: string): Promise<Array<{
    projectId: string;
    projectName: string;
    totalTasks: number;
    completedTasks: number;
    progressPercentage: number;
    status: string;
  }>>;
  getWorkloadDistributionOverTime(departmentId: string, startDate: Date, endDate: Date): Promise<Array<{
    date: string;
    totalTasks: number;
    highPriority: number;
    mediumPriority: number;
    lowPriority: number;
  }>>;

  // Profile management operations
  getUsersByDepartment(departmentId: string): Promise<User[]>;
  updateUserProfile(userId: string, updates: UpdateUser): Promise<User>;
  getUserWithSkillsAndMetrics(userId: string): Promise<{
    user: User;
    skills: UserSkill[];
    performanceMetrics: UserPerformanceMetric[];
  } | undefined>;
  
  // User skills management
  getUserSkills(userId: string): Promise<UserSkill[]>;
  createUserSkill(skill: InsertUserSkill): Promise<UserSkill>;
  updateUserSkill(skillId: string, updates: UpdateUserSkill): Promise<UserSkill>;
  deleteUserSkill(skillId: string): Promise<void>;
  
  // Performance metrics management
  getUserPerformanceMetrics(userId: string, startDate?: Date, endDate?: Date): Promise<UserPerformanceMetric[]>;
  createUserPerformanceMetric(metric: InsertUserPerformanceMetric): Promise<UserPerformanceMetric>;
  updateUserPerformanceMetric(metricId: string, updates: Partial<InsertUserPerformanceMetric>): Promise<UserPerformanceMetric>;
  
  // Enhanced team workload with capacity
  getTeamWorkloadWithCapacity(departmentId: string): Promise<Array<{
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
  }>>;

  // Chat conversation operations
  createConversation(conversation: InsertConversation): Promise<Conversation>;
  getConversationsByUser(userId: string): Promise<Conversation[]>;
  getConversation(id: string): Promise<Conversation | undefined>;
  updateConversation(id: string, updates: UpdateConversation): Promise<Conversation>;
  deleteConversation(id: string): Promise<void>;
  setActiveConversation(userId: string, conversationId: string): Promise<void>;
  getActiveConversation(userId: string): Promise<Conversation | undefined>;

  // Chat message operations
  createChatMessage(message: InsertChatMessage): Promise<ChatMessage>;
  getMessagesByConversation(conversationId: string): Promise<ChatMessage[]>;
  deleteChatMessage(id: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    try {
      // First try to find existing user by email
      const existingUser = await db.select().from(users).where(eq(users.email, userData.email));
      
      if (existingUser.length > 0) {
        // User with this email exists, update their record with new ID and data
        const [updated] = await db
          .update(users)
          .set({
            ...userData,
            updatedAt: new Date(),
          })
          .where(eq(users.email, userData.email))
          .returning();
        return updated;
      } else {
        // Get default department for new users
        const [defaultDepartment] = await db.select().from(departments).limit(1);
        const defaultDepartmentId = defaultDepartment?.id || "7ae06b5e-666b-4320-ab6d-bc896cb22116";
        
        // No existing user with this email, safe to insert with default department
        const [created] = await db
          .insert(users)
          .values({
            ...userData,
            departmentId: userData.departmentId || defaultDepartmentId,
          })
          .returning();
        return created;
      }
    } catch (error) {
      // If there's still a conflict, try upsert by ID as fallback
      console.error('Error during user upsert, trying fallback:', error);
      
      // Get default department for fallback case too
      const [defaultDepartment] = await db.select().from(departments).limit(1);
      const defaultDepartmentId = defaultDepartment?.id || "7ae06b5e-666b-4320-ab6d-bc896cb22116";
      
      const result = await db
        .insert(users)
        .values({
          ...userData,
          departmentId: userData.departmentId || defaultDepartmentId,
        })
        .onConflictDoUpdate({
          target: users.id,
          set: {
            ...userData,
            departmentId: userData.departmentId || defaultDepartmentId,
            updatedAt: new Date(),
          },
        })
        .returning();
      return result[0];
    }
  }

  async getDepartmentsByHeadManager(headManagerId: string): Promise<Department[]> {
    return await db.select().from(departments).where(eq(departments.headManagerId, headManagerId));
  }

  async createDepartment(department: InsertDepartment): Promise<Department> {
    const [created] = await db.insert(departments).values(department).returning();
    return created;
  }

  async getTasksByDepartment(departmentId: string): Promise<Task[]> {
    return await db
      .select()
      .from(tasks)
      .where(eq(tasks.departmentId, departmentId))
      .orderBy(desc(tasks.createdAt));
  }

  async createTask(task: InsertTask): Promise<Task> {
    const [created] = await db.insert(tasks).values(task).returning();
    return created;
  }

  async updateTask(id: string, task: Partial<InsertTask>): Promise<Task> {
    const [updated] = await db
      .update(tasks)
      .set({ ...task, updatedAt: new Date() })
      .where(eq(tasks.id, id))
      .returning();
    return updated;
  }

  async deleteTask(id: string): Promise<void> {
    await db.delete(tasks).where(eq(tasks.id, id));
  }

  async getTaskStats(departmentId: string): Promise<{
    total: number;
    completed: number;
    inProgress: number;
    overdue: number;
  }> {
    const stats = await db
      .select({
        status: tasks.status,
        count: count(),
      })
      .from(tasks)
      .where(eq(tasks.departmentId, departmentId))
      .groupBy(tasks.status);

    const result = {
      total: 0,
      completed: 0,
      inProgress: 0,
      overdue: 0,
    };

    stats.forEach(stat => {
      result.total += stat.count;
      if (stat.status === 'completed') result.completed = stat.count;
      if (stat.status === 'in_progress') result.inProgress = stat.count;
      if (stat.status === 'overdue') result.overdue = stat.count;
    });

    return result;
  }

  async getProjectsByDepartment(departmentId: string): Promise<Project[]> {
    return await db
      .select()
      .from(projects)
      .where(eq(projects.departmentId, departmentId))
      .orderBy(desc(projects.createdAt));
  }

  async createProject(project: InsertProject): Promise<Project> {
    const [created] = await db.insert(projects).values(project).returning();
    return created;
  }

  async updateProject(id: string, project: Partial<InsertProject>): Promise<Project> {
    const [updated] = await db
      .update(projects)
      .set({ ...project, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return updated;
  }

  async deleteProject(id: string): Promise<void> {
    await db.delete(projects).where(eq(projects.id, id));
  }

  async getApprovalsByDepartment(departmentId: string): Promise<Approval[]> {
    return await db
      .select()
      .from(approvals)
      .where(eq(approvals.departmentId, departmentId))
      .orderBy(desc(approvals.createdAt));
  }

  async createApproval(approval: InsertApproval): Promise<Approval> {
    const [created] = await db.insert(approvals).values(approval).returning();
    return created;
  }

  async updateApproval(id: string, approval: Partial<InsertApproval>): Promise<Approval> {
    const [updated] = await db
      .update(approvals)
      .set({ ...approval, updatedAt: new Date() })
      .where(eq(approvals.id, id))
      .returning();
    return updated;
  }

  async deleteApproval(id: string): Promise<void> {
    await db.delete(approvals).where(eq(approvals.id, id));
  }

  async getTeamWorkload(departmentId: string): Promise<Array<{
    userId: string;
    firstName: string;
    lastName: string;
    taskCount: number;
    completedTasks: number;
  }>> {
    const workload = await db
      .select({
        userId: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        taskCount: count(tasks.id),
        completedTasks: sql<number>`COUNT(CASE WHEN ${tasks.status} = 'completed' THEN 1 END)`,
      })
      .from(users)
      .leftJoin(tasks, eq(users.id, tasks.assigneeId))
      .where(eq(users.departmentId, departmentId))
      .groupBy(users.id, users.firstName, users.lastName);

    return workload.map(w => ({
      userId: w.userId,
      firstName: w.firstName || '',
      lastName: w.lastName || '',
      taskCount: w.taskCount,
      completedTasks: Number(w.completedTasks),
    }));
  }

  // Notification operations
  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [created] = await db.insert(notifications).values(notification).returning();
    return created;
  }

  async getNotificationsByUser(userId: string): Promise<Notification[]> {
    return await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));
  }

  async getUnreadNotificationsByUser(userId: string): Promise<Notification[]> {
    return await db
      .select()
      .from(notifications)
      .where(and(
        eq(notifications.userId, userId),
        eq(notifications.isRead, false)
      ))
      .orderBy(desc(notifications.createdAt));
  }

  async markNotificationAsRead(id: string): Promise<Notification> {
    const [updated] = await db
      .update(notifications)
      .set({ 
        isRead: true, 
        readAt: new Date(),
        updatedAt: new Date() 
      })
      .where(eq(notifications.id, id))
      .returning();
    return updated;
  }

  async markAllNotificationsAsRead(userId: string): Promise<void> {
    await db
      .update(notifications)
      .set({ 
        isRead: true, 
        readAt: new Date(),
        updatedAt: new Date() 
      })
      .where(and(
        eq(notifications.userId, userId),
        eq(notifications.isRead, false)
      ));
  }

  async deleteNotification(id: string): Promise<void> {
    await db.delete(notifications).where(eq(notifications.id, id));
  }

  // Session operations (for WebSocket authentication)
  async getSessionBySessionId(sessionId: string): Promise<any> {
    try {
      // Remove the session ID prefix if it exists
      const cleanSessionId = sessionId.replace(/^s:/, '').split('.')[0];
      const [session] = await db.select().from(sessions).where(eq(sessions.sid, cleanSessionId));
      return session ? session.sess : null;
    } catch (error) {
      console.error('Error fetching session:', error);
      return null;
    }
  }

  // Deadline monitoring
  async getTasksWithUpcomingDeadlines(beforeDate: Date): Promise<Task[]> {
    const now = new Date();
    return await db
      .select()
      .from(tasks)
      .where(and(
        sql`${tasks.dueDate} IS NOT NULL`,
        gte(tasks.dueDate, now),
        lt(tasks.dueDate, beforeDate),
        sql`${tasks.status} != 'completed'`
      ));
  }

  async getOverdueTasks(): Promise<Task[]> {
    const now = new Date();
    return await db
      .select()
      .from(tasks)
      .where(and(
        sql`${tasks.dueDate} IS NOT NULL`,
        lt(tasks.dueDate, now),
        sql`${tasks.status} != 'completed'`
      ));
  }

  // Analytics method implementations
  async getTaskCompletionOverTime(departmentId: string, startDate: Date, endDate: Date): Promise<Array<{
    date: string;
    completed: number;
    created: number;
  }>> {
    const completedTasks = await db
      .select({
        date: sql<string>`DATE(${tasks.completedAt})`,
        count: count(),
      })
      .from(tasks)
      .where(and(
        eq(tasks.departmentId, departmentId),
        gte(tasks.completedAt, startDate),
        lt(tasks.completedAt, endDate),
        eq(tasks.status, 'completed')
      ))
      .groupBy(sql`DATE(${tasks.completedAt})`);

    const createdTasks = await db
      .select({
        date: sql<string>`DATE(${tasks.createdAt})`,
        count: count(),
      })
      .from(tasks)
      .where(and(
        eq(tasks.departmentId, departmentId),
        gte(tasks.createdAt, startDate),
        lt(tasks.createdAt, endDate)
      ))
      .groupBy(sql`DATE(${tasks.createdAt})`);

    // Merge and format data
    const dateMap = new Map<string, { completed: number; created: number }>();
    
    // Initialize all dates in range with 0 values
    const currentDate = new Date(startDate);
    while (currentDate <= endDate) {
      const dateStr = currentDate.toISOString().split('T')[0];
      dateMap.set(dateStr, { completed: 0, created: 0 });
      currentDate.setDate(currentDate.getDate() + 1);
    }

    // Fill in completed tasks
    completedTasks.forEach(task => {
      if (task.date) {
        const existing = dateMap.get(task.date) || { completed: 0, created: 0 };
        existing.completed = task.count;
        dateMap.set(task.date, existing);
      }
    });

    // Fill in created tasks
    createdTasks.forEach(task => {
      if (task.date) {
        const existing = dateMap.get(task.date) || { completed: 0, created: 0 };
        existing.created = task.count;
        dateMap.set(task.date, existing);
      }
    });

    return Array.from(dateMap.entries()).map(([date, data]) => ({
      date,
      completed: data.completed,
      created: data.created,
    })).sort((a, b) => a.date.localeCompare(b.date));
  }

  async getTeamPerformanceMetrics(departmentId: string, startDate: Date, endDate: Date): Promise<Array<{
    userId: string;
    firstName: string;
    lastName: string;
    totalTasks: number;
    completedTasks: number;
    avgTaskDuration: number;
    onTimeDeliveryRate: number;
  }>> {
    const teamMetrics = await db
      .select({
        userId: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        totalTasks: count(tasks.id),
        completedTasks: sql<number>`COUNT(CASE WHEN ${tasks.status} = 'completed' THEN 1 END)`,
        avgDuration: sql<number>`AVG(CASE WHEN ${tasks.status} = 'completed' AND ${tasks.completedAt} IS NOT NULL THEN EXTRACT(epoch FROM (${tasks.completedAt} - ${tasks.createdAt})) / 86400 END)`,
        onTimeTasks: sql<number>`COUNT(CASE WHEN ${tasks.status} = 'completed' AND ${tasks.dueDate} IS NOT NULL AND ${tasks.completedAt} <= ${tasks.dueDate} THEN 1 END)`,
        tasksWithDueDate: sql<number>`COUNT(CASE WHEN ${tasks.status} = 'completed' AND ${tasks.dueDate} IS NOT NULL THEN 1 END)`
      })
      .from(users)
      .leftJoin(tasks, and(
        eq(users.id, tasks.assigneeId),
        gte(tasks.createdAt, startDate),
        lt(tasks.createdAt, endDate)
      ))
      .where(eq(users.departmentId, departmentId))
      .groupBy(users.id, users.firstName, users.lastName);

    return teamMetrics.map(metric => ({
      userId: metric.userId,
      firstName: metric.firstName || '',
      lastName: metric.lastName || '',
      totalTasks: metric.totalTasks,
      completedTasks: Number(metric.completedTasks),
      avgTaskDuration: Number(metric.avgDuration) || 0,
      onTimeDeliveryRate: metric.tasksWithDueDate > 0 
        ? (Number(metric.onTimeTasks) / Number(metric.tasksWithDueDate)) * 100 
        : 0,
    }));
  }

  async getProjectProgressAnalytics(departmentId: string): Promise<Array<{
    projectId: string;
    projectName: string;
    totalTasks: number;
    completedTasks: number;
    progressPercentage: number;
    status: string;
  }>> {
    // BUG FIX: Fixed project progress calculation by ensuring tasks are properly linked to projects
    // Previously all tasks had project_id = NULL, causing 0% progress for all projects
    // Now tasks are properly assigned to projects based on their content/type
    const projectProgress = await db
      .select({
        projectId: projects.id,
        projectName: projects.name,
        status: projects.status,
        totalTasks: count(tasks.id),
        completedTasks: sql<number>`COUNT(CASE WHEN ${tasks.status} = 'completed' THEN 1 END)`,
      })
      .from(projects)
      .leftJoin(tasks, eq(projects.id, tasks.projectId)) // LEFT JOIN ensures projects show even with 0 tasks
      .where(eq(projects.departmentId, departmentId))
      .groupBy(projects.id, projects.name, projects.status);

    return projectProgress.map(project => ({
      projectId: project.projectId,
      projectName: project.projectName,
      totalTasks: project.totalTasks,
      completedTasks: Number(project.completedTasks),
      // CALCULATION FIX: Progress = (Completed Tasks / Total Tasks) * 100
      // Handles division by zero when totalTasks = 0
      progressPercentage: project.totalTasks > 0 
        ? (Number(project.completedTasks) / project.totalTasks) * 100 
        : 0,
      status: project.status || 'planning',
    }));
  }

  async getWorkloadDistributionOverTime(departmentId: string, startDate: Date, endDate: Date): Promise<Array<{
    date: string;
    totalTasks: number;
    highPriority: number;
    mediumPriority: number;
    lowPriority: number;
  }>> {
    const workloadData = await db
      .select({
        date: sql<string>`DATE(${tasks.createdAt})`,
        totalTasks: count(),
        highPriority: sql<number>`COUNT(CASE WHEN ${tasks.priority} = 'high' THEN 1 END)`,
        mediumPriority: sql<number>`COUNT(CASE WHEN ${tasks.priority} = 'medium' THEN 1 END)`,
        lowPriority: sql<number>`COUNT(CASE WHEN ${tasks.priority} = 'low' THEN 1 END)`,
      })
      .from(tasks)
      .where(and(
        eq(tasks.departmentId, departmentId),
        gte(tasks.createdAt, startDate),
        lt(tasks.createdAt, endDate)
      ))
      .groupBy(sql`DATE(${tasks.createdAt})`);

    // Initialize all dates in range with 0 values
    const dateMap = new Map<string, {
      totalTasks: number;
      highPriority: number;
      mediumPriority: number;
      lowPriority: number;
    }>();
    
    const currentDate = new Date(startDate);
    while (currentDate <= endDate) {
      const dateStr = currentDate.toISOString().split('T')[0];
      dateMap.set(dateStr, {
        totalTasks: 0,
        highPriority: 0,
        mediumPriority: 0,
        lowPriority: 0,
      });
      currentDate.setDate(currentDate.getDate() + 1);
    }

    // Fill in actual data
    workloadData.forEach(data => {
      if (data.date) {
        dateMap.set(data.date, {
          totalTasks: data.totalTasks,
          highPriority: Number(data.highPriority),
          mediumPriority: Number(data.mediumPriority),
          lowPriority: Number(data.lowPriority),
        });
      }
    });

    return Array.from(dateMap.entries()).map(([date, data]) => ({
      date,
      ...data,
    })).sort((a, b) => a.date.localeCompare(b.date));
  }

  // Profile management operations
  async getUsersByDepartment(departmentId: string): Promise<User[]> {
    return await db
      .select()
      .from(users)
      .where(eq(users.departmentId, departmentId))
      .orderBy(users.firstName, users.lastName);
  }

  async updateUserProfile(userId: string, updates: UpdateUser): Promise<User> {
    const [updated] = await db
      .update(users)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    return updated;
  }

  async getUserWithSkillsAndMetrics(userId: string): Promise<{
    user: User;
    skills: UserSkill[];
    performanceMetrics: UserPerformanceMetric[];
  } | undefined> {
    const user = await this.getUser(userId);
    if (!user) return undefined;

    const [skills, metrics] = await Promise.all([
      this.getUserSkills(userId),
      this.getUserPerformanceMetrics(userId)
    ]);

    return { user, skills, performanceMetrics: metrics };
  }

  // User skills management
  async getUserSkills(userId: string): Promise<UserSkill[]> {
    return await db
      .select()
      .from(userSkills)
      .where(eq(userSkills.userId, userId))
      .orderBy(userSkills.skillName);
  }

  async createUserSkill(skill: InsertUserSkill): Promise<UserSkill> {
    const [created] = await db
      .insert(userSkills)
      .values(skill)
      .returning();
    return created;
  }

  async updateUserSkill(skillId: string, updates: UpdateUserSkill): Promise<UserSkill> {
    const [updated] = await db
      .update(userSkills)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(userSkills.id, skillId))
      .returning();
    return updated;
  }

  async deleteUserSkill(skillId: string): Promise<void> {
    await db.delete(userSkills).where(eq(userSkills.id, skillId));
  }

  // Performance metrics management
  async getUserPerformanceMetrics(userId: string, startDate?: Date, endDate?: Date): Promise<UserPerformanceMetric[]> {
    let query = db
      .select()
      .from(userPerformanceMetrics)
      .where(eq(userPerformanceMetrics.userId, userId));

    if (startDate && endDate) {
      query = query.where(and(
        eq(userPerformanceMetrics.userId, userId),
        gte(userPerformanceMetrics.createdAt, startDate),
        lt(userPerformanceMetrics.createdAt, endDate)
      ));
    }

    return await query.orderBy(desc(userPerformanceMetrics.createdAt));
  }

  async createUserPerformanceMetric(metric: InsertUserPerformanceMetric): Promise<UserPerformanceMetric> {
    const [created] = await db
      .insert(userPerformanceMetrics)
      .values(metric)
      .returning();
    return created;
  }

  async updateUserPerformanceMetric(metricId: string, updates: Partial<InsertUserPerformanceMetric>): Promise<UserPerformanceMetric> {
    const [updated] = await db
      .update(userPerformanceMetrics)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(userPerformanceMetrics.id, metricId))
      .returning();
    return updated;
  }

  // Enhanced team workload with capacity
  async getTeamWorkloadWithCapacity(departmentId: string): Promise<Array<{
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
  }>> {
    const workload = await db
      .select({
        userId: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        profileImageUrl: users.profileImageUrl,
        maxCapacity: users.maxCapacity,
        availability: users.availability,
        performanceRating: users.performanceRating,
        skills: users.skills,
        taskCount: count(tasks.id),
        completedTasks: sql<number>`COUNT(CASE WHEN ${tasks.status} = 'completed' THEN 1 END)`,
      })
      .from(users)
      .leftJoin(tasks, and(
        eq(users.id, tasks.assigneeId),
        sql`${tasks.status} IN ('todo', 'in_progress')` // Only count active tasks for capacity
      ))
      .where(eq(users.departmentId, departmentId))
      .groupBy(users.id, users.firstName, users.lastName, users.email, 
               users.profileImageUrl, users.maxCapacity, users.availability, 
               users.performanceRating, users.skills);

    return workload.map(w => ({
      userId: w.userId,
      firstName: w.firstName || '',
      lastName: w.lastName || '',
      email: w.email || '',
      profileImageUrl: w.profileImageUrl,
      taskCount: w.taskCount,
      completedTasks: Number(w.completedTasks),
      maxCapacity: w.maxCapacity || 10,
      availability: w.availability || 'available',
      performanceRating: w.performanceRating || '3.50',
      utilizationPercentage: w.maxCapacity > 0 
        ? Math.round((w.taskCount / (w.maxCapacity || 10)) * 100)
        : 0,
      skills: w.skills || [],
    }));
  }

  // Chat conversation operations
  async createConversation(conversation: InsertConversation): Promise<Conversation> {
    // First, set all existing conversations as inactive for this user
    await db.update(conversations)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(conversations.userId, conversation.userId));

    // Create new conversation as active
    const [result] = await db.insert(conversations)
      .values({ ...conversation, isActive: true })
      .returning();
    return result;
  }

  async getConversationsByUser(userId: string): Promise<Conversation[]> {
    return await db.select()
      .from(conversations)
      .where(eq(conversations.userId, userId))
      .orderBy(desc(conversations.updatedAt));
  }

  async getConversation(id: string): Promise<Conversation | undefined> {
    const [conversation] = await db.select()
      .from(conversations)
      .where(eq(conversations.id, id));
    return conversation;
  }

  async updateConversation(id: string, updates: UpdateConversation): Promise<Conversation> {
    const [result] = await db.update(conversations)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(conversations.id, id))
      .returning();
    return result;
  }

  async deleteConversation(id: string): Promise<void> {
    // Delete all messages in the conversation first
    await db.delete(chatMessages)
      .where(eq(chatMessages.conversationId, id));
    
    // Then delete the conversation
    await db.delete(conversations)
      .where(eq(conversations.id, id));
  }

  async setActiveConversation(userId: string, conversationId: string): Promise<void> {
    // Set all conversations as inactive for this user
    await db.update(conversations)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(conversations.userId, userId));

    // Set the specified conversation as active
    await db.update(conversations)
      .set({ isActive: true, updatedAt: new Date() })
      .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)));
  }

  async getActiveConversation(userId: string): Promise<Conversation | undefined> {
    const [conversation] = await db.select()
      .from(conversations)
      .where(and(
        eq(conversations.userId, userId),
        eq(conversations.isActive, true)
      ));
    return conversation;
  }

  // Chat message operations
  async createChatMessage(message: InsertChatMessage): Promise<ChatMessage> {
    // Update conversation's updatedAt timestamp when a new message is added
    await db.update(conversations)
      .set({ updatedAt: new Date() })
      .where(eq(conversations.id, message.conversationId));

    const [result] = await db.insert(chatMessages)
      .values(message)
      .returning();
    return result;
  }

  async getMessagesByConversation(conversationId: string): Promise<ChatMessage[]> {
    return await db.select()
      .from(chatMessages)
      .where(eq(chatMessages.conversationId, conversationId))
      .orderBy(chatMessages.createdAt);
  }

  async deleteChatMessage(id: string): Promise<void> {
    await db.delete(chatMessages)
      .where(eq(chatMessages.id, id));
  }
}

export const storage = new DatabaseStorage();
