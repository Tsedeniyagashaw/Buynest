import API from "./api";

export const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });

// Sends one file as the request body.
export const upload = (path, file) => {
  if (file.size > 2 * 1024 * 1024) return Promise.reject({ response: { data: { message: "Files must be 2 MB or smaller" } } });
  return API.post(path, file, { headers: { ...auth().headers, "Content-Type": file.type } });
};
