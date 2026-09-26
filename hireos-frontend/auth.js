import API from "./api";

export const loginUser = async (email, password) => {
  return API.post("/auth/login", {
    email: email,
    password: password
  });
};