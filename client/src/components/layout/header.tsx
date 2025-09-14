import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Bot } from "lucide-react";
import { NotificationBell } from "./notification-bell";

interface HeaderProps {
  title: string;
  subtitle: string;
  children?: React.ReactNode;
}

export default function Header({ title, subtitle, children }: HeaderProps) {
  const [showAIAgent, setShowAIAgent] = useState(false);

  const handleAIAgentClick = () => {
    setShowAIAgent(true);
    // Trigger AI Agent modal
    const event = new CustomEvent('openAIAgent');
    window.dispatchEvent(event);
  };

  return (
    <header className="glass-card border-b border-border/50 px-6 py-4 mx-4 my-2 rounded-xl" data-testid="header">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground" data-testid="text-page-title">{title}</h2>
          <p className="text-muted-foreground" data-testid="text-page-subtitle">{subtitle}</p>
        </div>
        <div className="flex items-center space-x-4">
          {/* AI Agent Button */}
          <Button 
            onClick={handleAIAgentClick}
            className="gradient-primary text-slate-700 hover:opacity-90 transition-all duration-300 ai-agent-pulse glow-primary hover:scale-105"
            data-testid="button-ai-assistant"
          >
            <Bot className="w-4 h-4 mr-2 text-slate-700" />
            AI Assistant
          </Button>
          
          {/* Custom action buttons passed as children */}
          {children}
          
          {/* Real-time Notifications */}
          <NotificationBell />
        </div>
      </div>
    </header>
  );
}
