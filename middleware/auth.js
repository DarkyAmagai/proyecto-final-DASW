const jwt = require("jsonwebtoken");
function parseCookies(cookieHeader) {
  const list = {};
  if (!cookieHeader) return list;
  cookieHeader.split(";").forEach((cookie) => {
    const parts = cookie.split("=");
    list[parts.shift().trim()] = decodeURI(parts.join("="));
  });
  return list;
}
function auth(req, res, next) {
  const header = req.headers.authorization || "";
  let token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token && req.headers.cookie) {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies.token;
  }
  if (!token) {
    console.log("Auth failed: No token found in header or cookie");
    if (req.accepts("html")) return res.redirect("/login.html");
    return res.status(401).json({ error: "Token requerido" });
  }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    console.log(`Auth failed: Invalid token. Error: ${err.message}`);
    if (req.accepts("html")) return res.redirect("/login.html");
    return res.status(401).json({ error: "Token invalido" });
  }
}
function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      if (req.accepts("html")) return res.redirect("/");
      return res.status(403).json({ error: "No autorizado para este recurso" });
    }
    next();
  };
}
module.exports = { auth, allowRoles, parseCookies };