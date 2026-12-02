/// <reference types="react" />
/// <reference types="react-dom" />
/// <reference types="vite/client" />

// Ambient definitions for local development and IDE type checking.
// The 'react' and 'react/jsx-runtime' module errors in the VS Code editor are
// caused by @types/react using package.json "exports" conditions — the TS
// language server resolves them correctly at build time. These triple-slash
// references ensure the IDE picks them up without adding them to tsconfig paths
// (which would break vite-tsconfig-paths at build time).
// Resolves missing module and type errors when dependencies are managed remotely (Lovable cloud builds) or before local package installation.

interface ImportMetaEnv {
  readonly [key: string]: any;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module "*.css" {
  const content: Record<string, string>;
  export default content;
}

declare module "*.css?url" {
  const content: string;
  export default content;
}

declare module "*?url" {
  const content: string;
  export default content;
}

declare module "*.svg" {
  const content: string;
  export default content;
}

declare module "*.png" {
  const content: string;
  export default content;
}

declare module "*.jpg" {
  const content: string;
  export default content;
}

declare module "@tanstack/react-router" {
  export function createFileRoute(path: string): (opts?: any) => any;
  export function createRootRouteWithContext<T = any>(opts?: any): (opts?: any) => any;
  export function createRootRoute(opts?: any): any;
  export function createRoute(opts?: any): any;
  export function createRouter(opts?: any): any;
  export const HeadContent: any;
  export const Scripts: any;
  export interface ErrorComponentProps {
    error: any;
    reset: () => void;
    info?: any;
  }
  export const Link: any;
  export function useNavigate(): any;
  export function useParams(opts?: any): any;
  export function useSearch(opts?: any): any;
  export function useRouter(): any;
  export function redirect(opts?: any): any;
  export function notFound(opts?: any): any;
  export const Outlet: any;
}

declare module "lucide-react" {
  import type { ComponentType, SVGProps } from "react";

  export type LucideProps = SVGProps<SVGSVGElement> & {
    size?: number | string;
    color?: string;
    strokeWidth?: number | string;
    className?: string;
    [key: string]: any;
  };

  export type LucideIcon = ComponentType<LucideProps>;

  export const Activity: LucideIcon;
  export const AlertCircle: LucideIcon;
  export const AlertTriangle: LucideIcon;
  export const AlignCenter: LucideIcon;
  export const AlignLeft: LucideIcon;
  export const AlignRight: LucideIcon;
  export const ArrowDown: LucideIcon;
  export const ArrowDownRight: LucideIcon;
  export const ArrowLeft: LucideIcon;
  export const ArrowRight: LucideIcon;
  export const ArrowUp: LucideIcon;
  export const ArrowUpDown: LucideIcon;
  export const ArrowUpRight: LucideIcon;
  export const Award: LucideIcon;
  export const BarChart2: LucideIcon;
  export const BarChart3: LucideIcon;
  export const Bold: LucideIcon;
  export const BookOpen: LucideIcon;
  export const Brain: LucideIcon;
  export const Briefcase: LucideIcon;
  export const Calculator: LucideIcon;
  export const Calendar: LucideIcon;
  export const CalendarDays: LucideIcon;
  export const Camera: LucideIcon;
  export const Check: LucideIcon;
  export const CheckCircle: LucideIcon;
  export const CheckCircle2: LucideIcon;
  export const CheckSquare: LucideIcon;
  export const ChevronDown: LucideIcon;
  export const ChevronDownIcon: LucideIcon;
  export const ChevronLeft: LucideIcon;
  export const ChevronLeftIcon: LucideIcon;
  export const ChevronRight: LucideIcon;
  export const ChevronRightIcon: LucideIcon;
  export const ChevronUp: LucideIcon;
  export const Circle: LucideIcon;
  export const Clock: LucideIcon;
  export const Code: LucideIcon;
  export const Copy: LucideIcon;
  export const CreditCard: LucideIcon;
  export const Crosshair: LucideIcon;
  export const Database: LucideIcon;
  export const DollarSign: LucideIcon;
  export const Download: LucideIcon;
  export const Edit: LucideIcon;
  export const Edit2: LucideIcon;
  export const Edit3: LucideIcon;
  export const ExternalLink: LucideIcon;
  export const Eye: LucideIcon;
  export const EyeOff: LucideIcon;
  export const File: LucideIcon;
  export const FileCheck: LucideIcon;
  export const FileCheck2: LucideIcon;
  export const FileText: LucideIcon;
  export const Filter: LucideIcon;
  export const Flame: LucideIcon;
  export const GitBranch: LucideIcon;
  export const Globe: LucideIcon;
  export const GripVertical: LucideIcon;
  export const Heading1: LucideIcon;
  export const Heading2: LucideIcon;
  export const Heading3: LucideIcon;
  export const Heart: LucideIcon;
  export const HelpCircle: LucideIcon;
  export const Image: LucideIcon;
  export const Info: LucideIcon;
  export const Italic: LucideIcon;
  export const Key: LucideIcon;
  export const KeyRound: LucideIcon;
  export const Layers: LucideIcon;
  export const LayoutGrid: LucideIcon;
  export const LineChart: LucideIcon;
  export const Link: LucideIcon;
  export const List: LucideIcon;
  export const ListChecks: LucideIcon;
  export const ListOrdered: LucideIcon;
  export const Loader: LucideIcon;
  export const Loader2: LucideIcon;
  export const Lock: LucideIcon;
  export const LogIn: LucideIcon;
  export const LogOut: LucideIcon;
  export const Mail: LucideIcon;
  export const Maximize: LucideIcon;
  export const Maximize2: LucideIcon;
  export const Menu: LucideIcon;
  export const Minimize: LucideIcon;
  export const Minimize2: LucideIcon;
  export const Minus: LucideIcon;
  export const Moon: LucideIcon;
  export const MoreHorizontal: LucideIcon;
  export const MoreVertical: LucideIcon;
  export const Move: LucideIcon;
  export const PanelLeft: LucideIcon;
  export const PenLine: LucideIcon;
  export const Pencil: LucideIcon;
  export const Pin: LucideIcon;
  export const Plus: LucideIcon;
  export const Printer: LucideIcon;
  export const Quote: LucideIcon;
  export const Receipt: LucideIcon;
  export const Redo: LucideIcon;
  export const Redo2: LucideIcon;
  export const RefreshCw: LucideIcon;
  export const RotateCcw: LucideIcon;
  export const Scale: LucideIcon;
  export const Search: LucideIcon;
  export const Server: LucideIcon;
  export const Settings: LucideIcon;
  export const Shapes: LucideIcon;
  export const Share2: LucideIcon;
  export const Shield: LucideIcon;
  export const ShieldAlert: LucideIcon;
  export const ShieldCheck: LucideIcon;
  export const Smile: LucideIcon;
  export const Sparkles: LucideIcon;
  export const StickyNote: LucideIcon;
  export const Strikethrough: LucideIcon;
  export const Sun: LucideIcon;
  export const Tag: LucideIcon;
  export const Target: LucideIcon;
  export const Trash: LucideIcon;
  export const Trash2: LucideIcon;
  export const TrendingDown: LucideIcon;
  export const TrendingUp: LucideIcon;
  export const Underline: LucideIcon;
  export const Undo: LucideIcon;
  export const Undo2: LucideIcon;
  export const Upload: LucideIcon;
  export const User: LucideIcon;
  export const UserCheck: LucideIcon;
  export const UserPlus: LucideIcon;
  export const Users: LucideIcon;
  export const Volume2: LucideIcon;
  export const VolumeX: LucideIcon;
  export const Wallet: LucideIcon;
  export const X: LucideIcon;
  export const XCircle: LucideIcon;
  export const Zap: LucideIcon;
  export const ZoomIn: LucideIcon;
  export const ZoomOut: LucideIcon;

  const LucideDefault: Record<string, LucideIcon>;
  export default LucideDefault;
}

declare module "@tanstack/react-query" {
  export function useQuery(opts: any): any;
  export function useMutation(opts: any): any;
  export function useQueryClient(): any;
  export const QueryClientProvider: any;
  export class QueryClient {
    cancelQueries(filters?: any): Promise<void>;
    clear(): void;
    invalidateQueries(filters?: any): Promise<void>;
  }
}

declare module "sonner" {
  export const toast: {
    success: (msg: string, opts?: any) => void;
    error: (msg: string, opts?: any) => void;
    info: (msg: string, opts?: any) => void;
    warning: (msg: string, opts?: any) => void;
    [key: string]: any;
  };
}

declare module "ws" {
  export class WebSocket {
    static readonly CONNECTING: number;
    static readonly OPEN: number;
    static readonly CLOSING: number;
    static readonly CLOSED: number;
    readonly readyState: number;
    send(data: string | Uint8Array): void;
    close(code?: number, reason?: string): void;
    on(event: "message", listener: (data: { toString(): string }) => void): this;
    on(event: "close" | "error", listener: (...args: any[]) => void): this;
    on(event: string, listener: (...args: any[]) => void): this;
  }
  export class WebSocketServer {
    constructor(options: { noServer?: boolean; port?: number });
    handleUpgrade(
      req: any,
      socket: any,
      head: Buffer,
      callback: (client: WebSocket) => void,
    ): void;
  }
}
