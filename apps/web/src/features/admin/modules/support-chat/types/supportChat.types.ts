export type SupportConversationStatus = "OPEN" | "WAITING_CUSTOMER" | "RESOLVED";
export type SupportMessageSender = "CUSTOMER" | "STAFF" | "SYSTEM";

export interface SupportChatMessageItem {
  id: string;
  senderType: SupportMessageSender;
  senderName: string | null;
  content: string;
  attachments: string[];
  createdAt: string;
}

export interface SupportCustomerOrderBrief {
  id: string;
  orderNumber: string;
  orderStatus: string;
  totalAmount: number;
  isTailored: boolean;
  createdAt: string;
}

export interface SupportCustomerMeasurementBrief {
  profileName: string;
  height: number | null;
  weight: number | null;
  bust: number | null;
  waist: number | null;
  hips: number | null;
}

export interface SupportCustomerContext {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  measurement: SupportCustomerMeasurementBrief | null;
  recentOrders: SupportCustomerOrderBrief[];
}

export interface SupportConversationListItem {
  id: string;
  status: SupportConversationStatus;
  customerId: string | null;
  displayName: string;
  contactLine: string | null;
  isGuest: boolean;
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  unreadByAdmin: number;
  lastMessagePreview: string | null;
  lastMessageAt: string;
}

export interface SupportConversationDetail extends SupportConversationListItem {
  messages: SupportChatMessageItem[];
  customerContext: SupportCustomerContext | null;
}

export interface SupportChatDeskData {
  currentUserId: string;
  conversations: SupportConversationListItem[];
}
