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

export interface ClubSummary {
  id: string;
  name: string;
}

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  studentNumber?: string | null;
  role: Role;
  presidedClub?: ClubSummary | null;
}

export interface UserSummary {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  studentNumber?: string | null;
  role: Role;
  presidedClub?: ClubSummary | null;
}

export interface ClubItem {
  id: string;
  name: string;
  description?: string | null;
  presidentId?: string | null;
  president?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  _count?: {
    equipment: number;
  };
}

export interface EquipmentItem {
  id: string;
  name: string;
  description?: string | null;
  serialNumber?: string | null;
  status: EquipmentStatus;
  clubId: string;
  club?: ClubSummary;
  clubName?: string;
  hasStockAlert?: boolean;
  isBorrowedByMe?: boolean;
  createdAt?: string;
}

export interface LoanItem {
  id: string;
  equipmentId: string;
  userId: string;
  status: LoanStatus;
  borrowedAt: string;
  dueDate: string;
  returnedAt?: string | null;
  equipment?: {
    id: string;
    name: string;
    serialNumber?: string | null;
    status?: EquipmentStatus;
    club?: ClubSummary;
  };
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
