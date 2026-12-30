export const isStaff = (role) => role === "admin" || role === "seller" || role === "deliverer";

export const homeFor = (role) => (isStaff(role) ? `/${role}` : "/");
