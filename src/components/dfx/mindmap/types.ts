export type NodeShape = "rounded" | "rectangle" | "pill" | "diamond";
export type NodeFontSize = "sm" | "md" | "lg" | "xl";
export type NodeTextAlign = "left" | "center" | "right";
export type NodeType = "topic" | "subtopic" | "note" | "image";

export interface MindMapNode {
  id: string;
  type: NodeType;
  text: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  color?: string;
  textColor?: string;
  fontSize?: NodeFontSize;
  shape?: NodeShape;
  textAlign?: NodeTextAlign;
  bold?: boolean;
  italic?: boolean;
  emoji?: string;
  imageUrl?: string;
  noteContent?: string;
  parentId?: string | null;
}

export interface MindMapEdge {
  id: string;
  from: string;
  to: string;
  color?: string;
  style?: "curved" | "straight";
}

export interface MindMap {
  id: string;
  title: string;
  color: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  nodes: MindMapNode[];
  edges: MindMapEdge[];
  pan?: { x: number; y: number };
  zoom?: number;
}

