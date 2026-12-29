export const isStaff = (role) => role === "admin" || role === "seller";

export const homeFor = (role) => (isStaff(role) ? `/${role}` : "/");
