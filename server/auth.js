import jwt from "jsonwebtoken";

export const JWT_SECRET = process.env.JWT_SECRET || "lombard-dev-secret-change-me";

export function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, managerId: user.manager_id, name: user.name, username: user.username },
    JWT_SECRET,
    { expiresIn: "12h" }
  );
}

export function authRequired(req, res, next) {
  const h = req.headers.authorization || "";
  const tok = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!tok) return res.status(401).json({ error: "missing token" });
  try {
    req.user = jwt.verify(tok, JWT_SECRET);
    next();
  } catch (e) {
    return res.status(401).json({ error: "invalid token" });
  }
}

export function roleRequired(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "forbidden" });
    }
    next();
  };
}
