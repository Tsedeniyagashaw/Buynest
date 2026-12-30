export const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
export const birr = (value) => `ETB ${Number(value).toLocaleString()}`;
export const day = (value) => new Date(value).toLocaleDateString();
