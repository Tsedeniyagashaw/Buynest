const zones = require("./zones");

// The trimmed address, or null if anything is missing or invalid.
const cleanAddress = (body) => {
  const address = {};
  for (const field of ["fullName", "phone", "city", "subcity", "address"]) {
    const value = body?.[field];
    if (typeof value !== "string" || !value.trim() || value.trim().length > 200) return null;
    address[field] = value.trim();
  }
  return zones.includes(address.subcity) ? address : null;
};

module.exports = { cleanAddress };
