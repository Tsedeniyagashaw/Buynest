const PASSWORD_MESSAGE = "Use at least 8 characters with an uppercase letter, a lowercase letter and a number";

const isStrongPassword = (value) =>
  typeof value === "string" && value.length >= 8 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value);

module.exports = { isStrongPassword, PASSWORD_MESSAGE };
