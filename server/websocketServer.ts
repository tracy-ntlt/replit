import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'http';
import { parse } from 'cookie';
import { storage } from './storage';
import type { WebSocketNotification } from '@shared/schema';

interface AuthenticatedWebSocket extends WebSocket {
  userId?: string;
  departmentId?: string;
  isAlive?: boolean;
}

interface WebSocketMessage {
  type: 'ping' | 'pong' | 'subscribe' | 'unsubscribe';
  data?: any;
}

class WebSocketManager {
  private wss: WebSocketServer;
  private clients: Map<string, Set<AuthenticatedWebSocket>> = new Map(); // userId -> Set of WebSockets
  private departmentClients: Map<string, Set<AuthenticatedWebSocket>> = new Map(); // departmentId -> Set of WebSockets

  constructor(server: Server) {
    this.wss = new WebSocketServer({
      server,
      path: '/ws',
      verifyClient: async (info) => {
        try {
          // Extract cookies from the upgrade request
          const cookies = parse(info.req.headers.cookie || '');
          const sessionId = cookies['connect.sid'];
          
          if (!sessionId) {
            return false;
          }

          // Verify session exists and get user info
          const session = await storage.getSessionBySessionId(sessionId);
          if (!session) {
            return false;
          }

          return true;
        } catch (error) {
          console.error('WebSocket authentication error:', error);
          return false;
        }
      }
    });

    this.setupWebSocketHandlers();
    this.setupHeartbeat();
  }

  private setupWebSocketHandlers() {
    this.wss.on('connection', async (ws: AuthenticatedWebSocket, req) => {
      try {
        // Extract user info from session
        const cookies = parse(req.headers.cookie || '');
        const sessionId = cookies['connect.sid'];
        const session = await storage.getSessionBySessionId(sessionId);
        
        if (!session) {
          ws.close(1008, 'Authentication failed');
          return;
        }

        const userId = session.passport?.user?.claims?.sub;
        if (!userId) {
          ws.close(1008, 'User not found in session');
          return;
        }

        const user = await storage.getUser(userId);
        if (!user) {
          ws.close(1008, 'User not found');
          return;
        }

        // Set authentication info on the WebSocket
        ws.userId = userId;
        ws.departmentId = user.departmentId;
        ws.isAlive = true;

        // Add to client maps
        if (!this.clients.has(userId)) {
          this.clients.set(userId, new Set());
        }
        this.clients.get(userId)!.add(ws);

        if (user.departmentId) {
          if (!this.departmentClients.has(user.departmentId)) {
            this.departmentClients.set(user.departmentId, new Set());
          }
          this.departmentClients.get(user.departmentId)!.add(ws);
        }

        console.log(`WebSocket connected: ${userId} (department: ${user.departmentId})`);

        // Handle messages from client
        ws.on('message', (data) => {
          try {
            const message: WebSocketMessage = JSON.parse(data.toString());
            this.handleClientMessage(ws, message);
          } catch (error) {
            console.error('WebSocket message parsing error:', error);
          }
        });

        // Handle client disconnect
        ws.on('close', () => {
          this.removeClient(ws);
        });

        // Handle heartbeat
        ws.on('pong', () => {
          ws.isAlive = true;
        });

        // Send welcome message
        this.sendToClient(ws, {
          type: 'notification',
          data: {
            type: 'connection_established',
            title: 'Connected',
            message: 'Real-time notifications enabled'
          },
          timestamp: new Date().toISOString()
        });

      } catch (error) {
        console.error('WebSocket connection setup error:', error);
        ws.close(1011, 'Server error');
      }
    });
  }

  private setupHeartbeat() {
    setInterval(() => {
      this.wss.clients.forEach((ws: AuthenticatedWebSocket) => {
        if (!ws.isAlive) {
          this.removeClient(ws);
          ws.terminate();
          return;
        }

        ws.isAlive = false;
        ws.ping();
      });
    }, 30000); // 30 seconds
  }

  private handleClientMessage(ws: AuthenticatedWebSocket, message: WebSocketMessage) {
    switch (message.type) {
      case 'ping':
        this.sendToClient(ws, {
          type: 'notification',
          data: { type: 'pong' },
          timestamp: new Date().toISOString()
        });
        break;
      case 'subscribe':
        // Handle subscription to specific notification types
        console.log(`Client ${ws.userId} subscribing to:`, message.data);
        break;
      case 'unsubscribe':
        // Handle unsubscription
        console.log(`Client ${ws.userId} unsubscribing from:`, message.data);
        break;
    }
  }

  private removeClient(ws: AuthenticatedWebSocket) {
    if (ws.userId && this.clients.has(ws.userId)) {
      this.clients.get(ws.userId)!.delete(ws);
      if (this.clients.get(ws.userId)!.size === 0) {
        this.clients.delete(ws.userId);
      }
    }

    if (ws.departmentId && this.departmentClients.has(ws.departmentId)) {
      this.departmentClients.get(ws.departmentId)!.delete(ws);
      if (this.departmentClients.get(ws.departmentId)!.size === 0) {
        this.departmentClients.delete(ws.departmentId);
      }
    }

    console.log(`WebSocket disconnected: ${ws.userId}`);
  }

  private sendToClient(ws: AuthenticatedWebSocket, notification: WebSocketNotification) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(notification));
    }
  }

  // Public methods for sending notifications
  public sendToUser(userId: string, notification: WebSocketNotification) {
    const userClients = this.clients.get(userId);
    if (userClients) {
      userClients.forEach(ws => {
        this.sendToClient(ws, notification);
      });
    }
  }

  public sendToDepartment(departmentId: string, notification: WebSocketNotification, excludeUserId?: string) {
    const departmentClients = this.departmentClients.get(departmentId);
    if (departmentClients) {
      departmentClients.forEach(ws => {
        if (!excludeUserId || ws.userId !== excludeUserId) {
          this.sendToClient(ws, notification);
        }
      });
    }
  }

  public broadcast(notification: WebSocketNotification) {
    this.wss.clients.forEach((ws: AuthenticatedWebSocket) => {
      this.sendToClient(ws, notification);
    });
  }

  public getConnectedUsers(): string[] {
    return Array.from(this.clients.keys());
  }

  public getDepartmentConnections(departmentId: string): number {
    return this.departmentClients.get(departmentId)?.size || 0;
  }
}

export default WebSocketManager;