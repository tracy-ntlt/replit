import OpenAI from "openai";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_ENV_VAR || "default_key" 
});

export interface TaskAnalysisResult {
  priority: "low" | "medium" | "high";
  estimatedDuration: number; // in hours
  suggestedAssignee?: string;
  dependencies: string[];
  risks: string[];
  recommendations: string[];
}

export interface WorkloadAnalysisResult {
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

export interface ResourceAllocationResult {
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

export interface RiskDetectionResult {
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

export class AIService {
  async analyzeTaskFromDescription(description: string, projectContext?: string): Promise<TaskAnalysisResult> {
    try {
      const prompt = `
        Analyze the following task description and provide recommendations in JSON format:
        
        Task: ${description}
        ${projectContext ? `Project Context: ${projectContext}` : ''}
        
        Please analyze and provide:
        1. Priority level (low, medium, high)
        2. Estimated duration in hours
        3. Potential dependencies
        4. Risk factors
        5. Actionable recommendations
        
        Respond with JSON in this format:
        {
          "priority": "medium",
          "estimatedDuration": 8,
          "dependencies": ["dependency1", "dependency2"],
          "risks": ["risk1", "risk2"],
          "recommendations": ["recommendation1", "recommendation2"]
        }
      `;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are an expert project manager and task analyst. Provide structured analysis of tasks to help with project planning and resource allocation."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
      });

      const analysis = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        priority: analysis.priority || "medium",
        estimatedDuration: analysis.estimatedDuration || 4,
        dependencies: analysis.dependencies || [],
        risks: analysis.risks || [],
        recommendations: analysis.recommendations || []
      };
    } catch (error) {
      console.error("AI task analysis failed:", error);
      return {
        priority: "medium",
        estimatedDuration: 4,
        dependencies: [],
        risks: ["Unable to perform AI analysis"],
        recommendations: ["Manual review required"]
      };
    }
  }

  async analyzeTeamWorkload(teamData: Array<{
    userId: string;
    name: string;
    taskCount: number;
    completedTasks: number;
  }>, tasks: Array<{
    id: string;
    title: string;
    priority: string;
    dueDate?: Date;
    status: string;
  }>): Promise<WorkloadAnalysisResult> {
    try {
      const prompt = `
        Analyze the following team workload data and provide recommendations:
        
        Team Members:
        ${teamData.map(member => `- ${member.name}: ${member.taskCount} tasks (${member.completedTasks} completed)`).join('\n')}
        
        Current Tasks:
        ${tasks.map(task => `- ${task.title} (${task.priority} priority, status: ${task.status})`).join('\n')}
        
        Please analyze and provide:
        1. Overloaded team members who need task reduction
        2. Underutilized members who can take on more work
        3. Critical tasks that need immediate attention
        4. Overall workload recommendations
        
        Respond with JSON in this format:
        {
          "overloadedMembers": [{"userId": "id", "name": "name", "currentLoad": 15, "suggestedReduction": 3}],
          "underutilizedMembers": [{"userId": "id", "name": "name", "capacity": 5}],
          "criticalTasks": ["task1", "task2"],
          "recommendations": ["recommendation1", "recommendation2"]
        }
      `;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are an expert team lead and resource allocation specialist. Analyze team workloads and provide actionable recommendations for optimal productivity."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
      });

      const analysis = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        overloadedMembers: analysis.overloadedMembers || [],
        underutilizedMembers: analysis.underutilizedMembers || [],
        criticalTasks: analysis.criticalTasks || [],
        recommendations: analysis.recommendations || []
      };
    } catch (error) {
      console.error("AI workload analysis failed:", error);
      return {
        overloadedMembers: [],
        underutilizedMembers: [],
        criticalTasks: [],
        recommendations: ["Unable to perform AI analysis - manual review recommended"]
      };
    }
  }

  async generateTasksFromProjectIdea(idea: string, departmentContext: string): Promise<Array<{
    title: string;
    description: string;
    priority: "low" | "medium" | "high";
    estimatedDuration: number;
  }>> {
    try {
      const prompt = `
        Break down the following project idea into actionable tasks:
        
        Project Idea: ${idea}
        Department: ${departmentContext}
        
        Create a comprehensive task breakdown with:
        1. Clear, actionable task titles
        2. Detailed descriptions
        3. Appropriate priority levels
        4. Realistic time estimates in hours
        
        Respond with JSON array in this format:
        [
          {
            "title": "Task 1",
            "description": "Detailed description",
            "priority": "high",
            "estimatedDuration": 8
          }
        ]
      `;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are an expert project manager. Break down project ideas into well-structured, actionable tasks that teams can execute effectively."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || '{"tasks": []}');
      return result.tasks || result || [];
    } catch (error) {
      console.error("AI project breakdown failed:", error);
      return [{
        title: "Review Project Requirements",
        description: "Manual breakdown required - AI analysis failed",
        priority: "medium",
        estimatedDuration: 4
      }];
    }
  }

  async analyzeResourceAllocation(teamData: Array<{
    userId: string;
    firstName: string;
    lastName: string;
    taskCount: number;
    completedTasks: number;
  }>, tasks: Array<{
    id: string;
    title: string;
    priority: string;
    status: string;
    assigneeId?: string;
    dueDate?: Date;
    estimatedDuration?: number;
  }>, departmentContext?: string): Promise<ResourceAllocationResult> {
    try {
      const prompt = `
        Analyze the following team resource allocation and provide comprehensive optimization recommendations:
        
        Team Members:
        ${teamData.map(member => `- ${member.firstName} ${member.lastName} (ID: ${member.userId}): ${member.taskCount} total tasks, ${member.completedTasks} completed`).join('\n')}
        
        Current Tasks:
        ${tasks.map(task => `- ${task.title} (ID: ${task.id}, Priority: ${task.priority}, Status: ${task.status}, Assigned to: ${task.assigneeId || 'unassigned'}, Due: ${task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'no date'})`).join('\n')}
        
        Department Context: ${departmentContext || 'Engineering Department'}
        
        Please analyze and provide:
        1. Optimal task assignments based on workload distribution and priorities
        2. Redistribution suggestions to balance workload
        3. Capacity insights for each team member
        4. Priority adjustments for better resource utilization
        
        Focus on:
        - Balancing workload across team members
        - Ensuring high-priority tasks are properly resourced
        - Identifying overallocation and underutilization
        - Optimizing for both efficiency and deadline adherence
        
        Respond with JSON in this exact format:
        {
          "optimalAssignments": [{"taskId": "id", "taskTitle": "title", "currentAssignee": "name", "suggestedAssignee": "name", "reason": "explanation", "confidenceScore": 85}],
          "redistributionSuggestions": [{"fromUserId": "id", "fromUserName": "name", "toUserId": "id", "toUserName": "name", "taskIds": ["id1"], "expectedImpact": "impact description"}],
          "capacityInsights": [{"userId": "id", "userName": "name", "currentUtilization": 85, "optimalUtilization": 75, "recommendations": ["suggestion"]}],
          "priorityAdjustments": [{"taskId": "id", "taskTitle": "title", "currentPriority": "medium", "suggestedPriority": "high", "rationale": "explanation"}]
        }
      `;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are an expert resource allocation specialist and team optimization consultant. Provide data-driven recommendations for optimal team resource distribution, considering workload balance, skills, priorities, and deadlines."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
      });

      const analysis = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        optimalAssignments: analysis.optimalAssignments || [],
        redistributionSuggestions: analysis.redistributionSuggestions || [],
        capacityInsights: analysis.capacityInsights || [],
        priorityAdjustments: analysis.priorityAdjustments || []
      };
    } catch (error) {
      console.error("AI resource allocation analysis failed:", error);
      return {
        optimalAssignments: [],
        redistributionSuggestions: [],
        capacityInsights: [],
        priorityAdjustments: []
      };
    }
  }

  async detectProjectRisks(teamData: Array<{
    userId: string;
    firstName: string;
    lastName: string;
    taskCount: number;
    completedTasks: number;
  }>, tasks: Array<{
    id: string;
    title: string;
    priority: string;
    status: string;
    assigneeId?: string;
    dueDate?: Date;
    estimatedDuration?: number;
    dependencies?: string[];
  }>, projects: Array<{
    id: string;
    name: string;
    status: string;
    startDate?: Date;
    endDate?: Date;
  }>): Promise<RiskDetectionResult> {
    try {
      const currentDate = new Date().toISOString();
      
      const prompt = `
        Analyze the following project data and detect potential risks that could impact timeline, quality, or resource allocation:
        
        Current Date: ${currentDate}
        
        Team Members:
        ${teamData.map(member => `- ${member.firstName} ${member.lastName} (ID: ${member.userId}): ${member.taskCount} active tasks, ${member.completedTasks} completed, ${((member.completedTasks / Math.max(member.taskCount, 1)) * 100).toFixed(1)}% completion rate`).join('\n')}
        
        Current Tasks:
        ${tasks.map(task => `- ${task.title} (ID: ${task.id})
          Priority: ${task.priority}, Status: ${task.status}
          Assigned to: ${task.assigneeId || 'unassigned'}
          Due Date: ${task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'no deadline'}
          Estimated Duration: ${task.estimatedDuration || 'unknown'} hours`).join('\n')}
        
        Active Projects:
        ${projects.map(project => `- ${project.name} (Status: ${project.status}, End Date: ${project.endDate ? new Date(project.endDate).toLocaleDateString() : 'no end date'})`).join('\n')}
        
        Identify and analyze risks in these categories:
        1. Timeline Risks: deadline conflicts, resource bottlenecks, dependency issues
        2. Resource Risks: overallocation, skill gaps, single points of failure
        
        For each risk, assess severity and provide mitigation steps.
        Calculate an overall risk score (0-100) and provide critical actions needed.
        
        Respond with JSON in this exact format:
        {
          "timelineRisks": [{"type": "deadline_conflict", "severity": "high", "title": "title", "description": "desc", "affectedTasks": ["id"], "affectedMembers": ["id"], "estimatedImpact": "impact", "mitigationSteps": ["step"], "riskScore": 75}],
          "resourceRisks": [{"type": "overallocation", "severity": "medium", "title": "title", "description": "desc", "affectedMembers": ["id"], "recommendations": ["rec"], "riskScore": 65}],
          "overallRiskScore": 70,
          "criticalActions": ["action1", "action2"],
          "emergencyRecommendations": ["emergency action"]
        }
      `;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are an expert project risk analyst and management consultant. Identify potential project risks, assess their impact, and provide actionable mitigation strategies. Focus on timeline, resource, and operational risks that could derail project success."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
      });

      const analysis = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        timelineRisks: analysis.timelineRisks || [],
        resourceRisks: analysis.resourceRisks || [],
        overallRiskScore: analysis.overallRiskScore || 0,
        criticalActions: analysis.criticalActions || [],
        emergencyRecommendations: analysis.emergencyRecommendations || []
      };
    } catch (error) {
      console.error("AI risk detection analysis failed:", error);
      return {
        timelineRisks: [],
        resourceRisks: [],
        overallRiskScore: 0,
        criticalActions: ["Manual risk assessment required - AI analysis failed"],
        emergencyRecommendations: []
      };
    }
  }
}

export const aiService = new AIService();
