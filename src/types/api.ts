export type Role = "ADMIN" | "CLUB_PRESIDENT" | "MEMBER";

export type EquipmentStatus = "AVAILABLE" | "BORROWED" | "MAINTENANCE";

export type LoanStatus = "ACTIVE" | "RETURNED";

export type NotificationType =
  | "LOAN_CREATED"
  | "DUE_SOON_2_DAYS"
  | "DUE_TODAY"
  | "DUE_LAST_HOUR"
  | "NEW_STOCK"
  | "BACK_IN_STOCK";

export interface ApiErrorPayload {
  error: string;
  details?: Record<string, string[]>;
}

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  studentNumber?: string | null;
  role: Role;
  presidedClub?: {
    id: string;
    name: string;
  } | null;
}

export interface NotificationItem {
  id: string;
  userId: string;
  loanId?: string | null;
  equipmentId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  notifications: NotificationItem[];
  unreadCount: number;
}
