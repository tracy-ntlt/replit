import { useState } from 'react';
import { Bell, Check, CheckCheck, Wifi, WifiOff, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { useNotifications } from '@/hooks/useNotifications';
import { formatDistanceToNow } from 'date-fns';
import type { Notification } from '@shared/schema';

const NotificationItem = ({ 
  notification, 
  onMarkAsRead 
}: { 
  notification: Notification;
  onMarkAsRead: (id: string) => void;
}) => {
  const getTypeColor = (type: string) => {
    switch (type) {
      case 'task_assigned':
      case 'task_updated':
        return 'text-blue-600 bg-blue-100 dark:text-blue-400 dark:bg-blue-900';
      case 'task_deadline_approaching':
        return 'text-yellow-600 bg-yellow-100 dark:text-yellow-400 dark:bg-yellow-900';
      case 'task_overdue':
        return 'text-red-600 bg-red-100 dark:text-red-400 dark:bg-red-900';
      case 'approval_requested':
      case 'approval_status_changed':
        return 'text-purple-600 bg-purple-100 dark:text-purple-400 dark:bg-purple-900';
      case 'project_updated':
        return 'text-green-600 bg-green-100 dark:text-green-400 dark:bg-green-900';
      default:
        return 'text-gray-600 bg-gray-100 dark:text-gray-400 dark:bg-gray-900';
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'task_assigned': return 'Task Assigned';
      case 'task_updated': return 'Task Updated';
      case 'task_deadline_approaching': return 'Deadline Soon';
      case 'task_overdue': return 'Overdue';
      case 'approval_requested': return 'Approval Needed';
      case 'approval_status_changed': return 'Approval Update';
      case 'project_updated': return 'Project Update';
      default: return 'Notification';
    }
  };

  return (
    <div
      className={`p-3 border-l-4 transition-colors ${
        !notification.isRead 
          ? 'bg-blue-50 border-l-blue-500 dark:bg-blue-950/20 dark:border-l-blue-400' 
          : 'bg-background border-l-transparent'
      }`}
      data-testid={`notification-${notification.id}`}
    >
      <div className="flex items-start justify-between space-x-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2 mb-1">
            <Badge 
              variant="secondary" 
              className={`text-xs px-2 py-1 ${getTypeColor(notification.type)}`}
            >
              {getTypeLabel(notification.type)}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
            </span>
          </div>
          <h4 className="text-sm font-medium leading-tight">
            {notification.title}
          </h4>
          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
            {notification.message}
          </p>
        </div>
        {!notification.isRead && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onMarkAsRead(notification.id)}
            className="h-6 w-6 p-0 flex-shrink-0"
            data-testid={`mark-read-${notification.id}`}
          >
            <Check className="h-3 w-3" />
            <span className="sr-only">Mark as read</span>
          </Button>
        )}
      </div>
    </div>
  );
};

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const {
    unreadNotifications,
    stats,
    isLoading,
    isConnected,
    connectionError,
    markAsRead,
    markAllAsRead,
    reconnect,
    isMarkingAllAsRead,
  } = useNotifications();

  const hasUnread = stats.unreadCount > 0;

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="relative"
          data-testid="notification-bell"
        >
          <Bell className="h-5 w-5" />
          {hasUnread && (
            <Badge
              variant="destructive"
              className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 text-xs flex items-center justify-center"
              data-testid="notification-count"
            >
              {stats.unreadCount > 99 ? '99+' : stats.unreadCount}
            </Badge>
          )}
          <span className="sr-only">
            {hasUnread ? `${stats.unreadCount} unread notifications` : 'No unread notifications'}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center space-x-2">
            <h3 className="font-semibold">Notifications</h3>
            <div className="flex items-center space-x-1">
              {isConnected ? (
                <Wifi className="h-3 w-3 text-green-500" title="Connected" />
              ) : (
                <WifiOff className="h-3 w-3 text-red-500" title="Disconnected" />
              )}
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {!isConnected && (
              <Button
                variant="ghost"
                size="sm"
                onClick={reconnect}
                className="h-6 w-6 p-0"
                title="Reconnect"
                data-testid="reconnect-button"
              >
                <RotateCcw className="h-3 w-3" />
              </Button>
            )}
            {hasUnread && (
              <Button
                variant="ghost"
                size="sm"
                onClick={markAllAsRead}
                disabled={isMarkingAllAsRead}
                className="text-xs px-2 py-1"
                data-testid="mark-all-read"
              >
                <CheckCheck className="h-3 w-3 mr-1" />
                Mark all read
              </Button>
            )}
          </div>
        </div>

        {connectionError && (
          <div className="p-3 bg-red-50 border-b text-red-700 text-sm dark:bg-red-950/20 dark:text-red-400">
            Connection error: {connectionError}
          </div>
        )}

        <ScrollArea className="max-h-96">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">
              Loading notifications...
            </div>
          ) : unreadNotifications.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground" data-testid="no-notifications">
              <Bell className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No new notifications</p>
            </div>
          ) : (
            <div className="divide-y">
              {unreadNotifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onMarkAsRead={markAsRead}
                />
              ))}
            </div>
          )}
        </ScrollArea>

        {unreadNotifications.length > 0 && (
          <>
            <Separator />
            <div className="p-3 text-center">
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
                onClick={() => setIsOpen(false)}
                data-testid="view-all-notifications"
              >
                View all notifications
              </Button>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}