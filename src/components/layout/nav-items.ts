import type { BadgeVariant } from "@/components/ui";
import type { Role } from "@/types/api";

export interface NavItem {
  href: string;
  label: string;
  roles: Role[];
  icon: "catalog" | "loans" | "club" | "admin";
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Ekipmanlar",
    roles: ["MEMBER", "CLUB_PRESIDENT", "ADMIN"],
    icon: "catalog",
  },
  {
    href: "/loans",
    label: "Ödünç Geçmişim",
    roles: ["MEMBER", "CLUB_PRESIDENT", "ADMIN"],
    icon: "loans",
  },
  {
    href: "/club",
    label: "Kulüp Yönetimi",
    roles: ["CLUB_PRESIDENT"],
    icon: "club",
  },
  {
    href: "/admin",
    label: "Admin Paneli",
    roles: ["ADMIN"],
    icon: "admin",
  },
];

export const ROLE_META: Record<Role, { label: string; variant: BadgeVariant }> =
  {
    ADMIN: { label: "Admin", variant: "danger" },
    CLUB_PRESIDENT: { label: "Kulüp Başkanı", variant: "info" },
    MEMBER: { label: "Üye", variant: "default" },
  };

export function getNavItemsForRole(role?: Role | null): NavItem[] {
  if (!role) {
    return [];
  }
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
