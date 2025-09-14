import { useEffect, useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useWebSocket } from './useWebSocket';
import { useToast } from './use-toast';
import { useAuth } from './useAuth';
import { apiRequest } from '@/lib/queryClient';
import type { Notification, WebSocketNotification } from '@shared/schema';
import { Bell, CheckCircle, Clock, AlertTriangle, FileText, Users } from 'lucide-react';

interface NotificationStats {
  unreadCount: number;
}

export function useNotifications() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [stats, setStats] = useState<NotificationStats>({ unreadCount: 0 });

  // Get WebSocket URL - use current origin with ws protocol
  const getWebSocketUrl = () => {
    if (typeof window === 'undefined') return '';
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  };

  // Handle incoming WebSocket notifications
  const handleWebSocketMessage = useCallback((notification: WebSocketNotification) => {
    console.log('Received WebSocket notification:', notification);
    
    if (notification.type === 'notification' && notification.data) {
      // Show toast notification
      const data = notification.data;
      let icon = Bell;
      let variant: 'default' | 'destructive' = 'default';

      // Select appropriate icon and variant based on notification type
      switch (data.type) {
        case 'task_assigned':
        case 'task_updated':
          icon = CheckCircle;
          break;
        case 'task_deadline_approaching':
          icon = Clock;
          variant = 'default';
          break;
        case 'task_overdue':
          icon = AlertTriangle;
          variant = 'destructive';
          break;
        case 'approval_requested':
        case 'approval_status_changed':
          icon = FileText;
          break;
        case 'project_updated':
          icon = Users;
          break;
        default:
          icon = Bell;
      }

      // Show toast with icon
      toast({
        title: data.title || 'New Notification',
        description: data.message,
        variant,
        duration: data.type === 'task_overdue' ? 10000 : 5000, // Longer duration for overdue tasks
      });

      // Update unread count
      setStats(prev => ({ unreadCount: prev.unreadCount + 1 }));

      // Invalidate notifications queries to refresh the list
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/unread'] });
    }
  }, [toast, queryClient]);

  // WebSocket connection
  const webSocket = useWebSocket({
    url: getWebSocketUrl(),
    onMessage: handleWebSocketMessage,
    onConnect: () => {
      console.log('Notifications WebSocket connected');
      toast({
        title: 'Connected',
        description: 'Real-time notifications enabled',
        duration: 2000,
      });
    },
    onDisconnect: () => {
      console.log('Notifications WebSocket disconnected');
    },
    onError: (error) => {
      console.error('Notifications WebSocket error:', error);
    },
  });

  // Connect/disconnect based on authentication status
  useEffect(() => {
    if (isAuthenticated && !webSocket.isConnected && !webSocket.isConnecting) {
      webSocket.connect();
    } else if (!isAuthenticated && webSocket.isConnected) {
      webSocket.disconnect();
    }
  }, [isAuthenticated, webSocket]);

  // Queries for notifications
  const notificationsQuery = useQuery({
    queryKey: ['/api/notifications'],
    enabled: isAuthenticated,
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
  });

  const unreadNotificationsQuery = useQuery({
    queryKey: ['/api/notifications/unread'],
    enabled: isAuthenticated,
    refetchInterval: 2 * 60 * 1000, // Refetch every 2 minutes
    onSuccess: (data: Notification[]) => {
      setStats({ unreadCount: data.length });
    },
  });

  // Mutations
  const markAsReadMutation = useMutation({
    mutationFn: async (notificationId: string) => {
      return apiRequest("PATCH", `/api/notifications/${notificationId}/read`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/unread'] });
      setStats(prev => ({ unreadCount: Math.max(0, prev.unreadCount - 1) }));
    },
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("PATCH", '/api/notifications/read-all', {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/unread'] });
      setStats({ unreadCount: 0 });
      toast({
        title: 'All notifications marked as read',
        duration: 2000,
      });
    },
  });

  // Functions
  const markAsRead = useCallback((notificationId: string) => {
    markAsReadMutation.mutate(notificationId);
  }, [markAsReadMutation]);

  const markAllAsRead = useCallback(() => {
    markAllAsReadMutation.mutate();
  }, [markAllAsReadMutation]);

  const sendTestNotification = useCallback(() => {
    if (webSocket.isConnected) {
      webSocket.sendMessage({
        type: 'ping',
        data: { message: 'Test notification' },
      });
    }
  }, [webSocket]);

  // Initialize unread count on mount
  useEffect(() => {
    if (unreadNotificationsQuery.data) {
      setStats({ unreadCount: unreadNotificationsQuery.data.length });
    }
  }, [unreadNotificationsQuery.data]);

  return {
    // Data
    notifications: notificationsQuery.data || [],
    unreadNotifications: unreadNotificationsQuery.data || [],
    stats,
    
    // Loading states
    isLoading: notificationsQuery.isLoading || unreadNotificationsQuery.isLoading,
    isMarkingAsRead: markAsReadMutation.isPending,
    isMarkingAllAsRead: markAllAsReadMutation.isPending,
    
    // WebSocket connection state
    isConnected: webSocket.isConnected,
    isConnecting: webSocket.isConnecting,
    connectionError: webSocket.error,
    
    // Functions
    markAsRead,
    markAllAsRead,
    sendTestNotification,
    reconnect: webSocket.reconnect,
    
    // Refetch functions
    refetchNotifications: notificationsQuery.refetch,
    refetchUnread: unreadNotificationsQuery.refetch,
  };
}