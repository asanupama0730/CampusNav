export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
export const badRequest = (res, message) => res.status(400).json({ error: message });
export const isId = (s) => typeof s === "string" && /^[A-Za-z0-9_]{1,40}$/.test(s);

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server." });
}
