# Department Management System - TaskFlow

## Overview

TaskFlow is a comprehensive department management system built for engineering teams, featuring AI-powered task analysis and workflow optimization. The application enables department managers to track team performance, manage projects, oversee task assignments, and make data-driven decisions through intelligent analytics and recommendations.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript running on Vite for fast development and optimized builds
- **UI Library**: Shadcn/UI components built on Radix UI primitives with Tailwind CSS for styling
- **State Management**: TanStack Query (React Query) for server state management with optimistic updates
- **Routing**: Wouter for lightweight client-side routing
- **Form Management**: React Hook Form with Zod schema validation for type-safe form handling

### Backend Architecture
- **Runtime**: Node.js with Express.js web framework
- **Language**: TypeScript with ES modules for modern JavaScript features
- **API Design**: RESTful API endpoints with structured error handling and request logging
- **Middleware**: Custom authentication middleware, request logging, and error handling

### Authentication & Authorization
- **Provider**: Replit OAuth integration using OpenID Connect
- **Session Management**: Express sessions with PostgreSQL session store for persistence
- **Security**: HTTP-only cookies, CSRF protection, and secure session configuration
- **User Context**: Role-based access control with department-level permissions

### Database Architecture
- **Primary Database**: PostgreSQL with Neon serverless connection pooling
- **ORM**: Drizzle ORM for type-safe database operations and schema management
- **Schema Design**: 
  - Users table with department associations and role-based permissions
  - Departments with hierarchical manager relationships
  - Tasks with status tracking, priority levels, and assignment management
  - Projects with timeline management and progress tracking
  - Approvals workflow for department decision-making
  - Sessions table for authentication state persistence

### AI Integration
- **Provider**: OpenAI GPT-5 for intelligent task analysis and recommendations
- **Features**:
  - Automated task priority assessment and duration estimation
  - Team workload analysis with rebalancing suggestions
  - Risk identification and mitigation recommendations
  - Intelligent project planning and resource allocation
- **Implementation**: Service layer abstraction for AI operations with error handling and fallback mechanisms

### Development & Deployment
- **Build System**: Vite for frontend bundling with esbuild for server-side compilation
- **Development Tools**: 
  - Hot module replacement for rapid development
  - TypeScript compilation with strict type checking
  - ESLint and Prettier for code quality
  - Replit development environment integration
- **Asset Management**: PostCSS with Tailwind CSS processing and custom font loading

## External Dependencies

### Core Infrastructure
- **Database**: Neon PostgreSQL serverless database with connection pooling
- **Authentication**: Replit OAuth service for user identity management
- **AI Services**: OpenAI API for intelligent task analysis and recommendations

### Development Services
- **Version Control**: Git with Replit integration for collaborative development
- **Package Management**: npm with lockfile for reproducible builds
- **Build Tools**: Vite development server with Replit-specific plugins for enhanced debugging

### UI & Styling
- **Component Library**: Radix UI for accessible, unstyled components
- **Styling**: Tailwind CSS with custom design system and CSS variables
- **Icons**: Lucide React for consistent iconography
- **Fonts**: Google Fonts integration for typography (Inter, DM Sans, Fira Code, Geist Mono)

### Data & API
- **HTTP Client**: Fetch API with custom request/response handling
- **Form Validation**: Zod schema validation with React Hook Form integration
- **Date Handling**: date-fns for date manipulation and formatting
- **State Management**: TanStack Query for server state caching and synchronization