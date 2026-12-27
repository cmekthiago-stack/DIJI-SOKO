//RBAC (Role‑Based Access Control) is an access‑management model where permissions are 
// assigned to roles—such as “HR Manager” or “IT Admin”—and users gain permissions
//  by being assigned to those roles, simplifying security administration and 
// reducing unauthorized access.
import { UserRole } from "shared";

export type RbacRule = {
  method: string;
  path: string;
  roles: UserRole[];
}

const publicRoutes = [
  {
    method: "POST",
    path: "/auth/register",
  },
  {
    method: "POST",
    path: "/auth/login",
  }
] as const;

const rbacRules: RbacRule[] = [
  {
    method: "GET",
    path: "/auth/me",
    roles: ["USER", "ADMIN"],
  },
  {
  method: "POST",
  path: "/auth/seller-verification",
  roles: ["USER", "ADMIN"],
},
{
  method: "GET",
  path: "/auth/seller-verification/me",
  roles: ["USER", "ADMIN"],
},
  {
    method: "POST",
    path: "/tasks",
    roles: ["USER", "ADMIN"],
  },
{
  method: "POST",
  path: "/products/:productId/images",
  roles: ["USER", "ADMIN"],
},
  {
    method: "GET",
    path: "/products/:productId/images",
    roles: ["USER", "ADMIN"],
  },
    {
    method: "POST",
    path: "/tasks/:taskId/workflows",
    roles: ["USER", "ADMIN"],
  },
  {
  method: "GET",
  path: "/tasks",
  roles: ["USER", "ADMIN"],
  },
  {
  method: "GET",
  path: "/tasks/:id",
  roles: ["USER", "ADMIN"],
  },
{
  method: "DELETE",
  path: "/tasks/:id",
  roles: ["USER", "ADMIN"],
},
  {
    method: "PATCH",
    path: "/tasks/:id",
    roles: ["USER", "ADMIN"],
  },
  {
  method: "POST",
  path: "/orders",
  roles: ["USER", "ADMIN"],
},
{
  method: "GET",
  path: "/orders",
  roles: ["USER", "ADMIN"],
},
{
  method: "GET",
  path: "/orders/:id",
  roles: ["USER", "ADMIN"],
},
{
  method: "GET",
  path: "/orders/:id/fulfillment",
  roles: ["USER"],
},
{
  method: "PATCH",
  path: "/orders/:id/fulfillment",
  roles: ["USER"],
},
{
  method: "POST",
  path: "/orders/:id/fulfillment/confirm",
  roles: ["USER"],
},
{
  method: "PATCH",
  path: "/orders/:id/cancel",
  roles: ["USER", "ADMIN"],
},
{
  method: "POST",
  path: "/payments/orders/:id/stk-push",
  roles: ["USER", "ADMIN"],
  },
  {
  method: "GET",
  path: "/payments/orders/:id/status",
  roles: ["USER", "ADMIN"],
},
{
  method: "GET",
  path: "/auth/seller-verifications/pending",
  roles: ["ADMIN"],
},
{
  method: "PATCH",
  path: "/auth/seller-verifications/:id/review",
  roles: ["ADMIN"],
},
{
  method: "GET",
  path: "/admin/reconciliation",
  roles: ["ADMIN"],
},
{
  method: "GET",
  path: "/admin/reconciliation/:id",
  roles: ["ADMIN"],
},
{
  method: "POST",
  path: "/admin/reconciliation/:id/decisions",
  roles: ["ADMIN"],
},
];

function matchPath(pattern: string, actual: string): boolean{
  if(pattern === actual) {
    return true;
  }
  const patternParts = pattern.split("/");
  const actualParts = actual.split("/");
  if(patternParts.length !== actualParts.length) {
    return false    
  }
  return patternParts.every(
    (part, index) => part.startsWith(":") || part === actualParts[index]
  );
}

export function isPublicRoute(method: string, path: string): boolean{
  return publicRoutes.some(
    (route)=> route.method === method && matchPath(route.path, path )
  )
}

export function getAllowedRoles(
  method: string,
  path: string
): UserRole[] | null {
  const rule = rbacRules.find(
    (currentItem) => currentItem.method === method && matchPath(currentItem.path, path)
  )
  return rule?.roles ?? null;
}