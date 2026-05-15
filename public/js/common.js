const state = {
    token: localStorage.getItem("token") || "",
    user: JSON.parse(localStorage.getItem("user") || "null")
};
function esc(v) {
    return String(v ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[m]));
}
function dateFmt(v) {
    if (!v) return "-";
    return new Date(v).toLocaleDateString("es-MX");
}
function roleClass(role) {
    if (role === "alumno") return "role-alumno";
    if (role === "profesor") return "role-profesor";
    if (role === "encargado") return "role-encargado";
    return "role-administrador";
}
function headers(extra = {}) {
    const out = { "Content-Type": "application/json", ...extra };
    if (state.token) out.Authorization = `Bearer ${state.token}`;
    return out;
}
async function api(path, options = {}) {
    const res = await fetch(path, { ...options, headers: headers(options.headers || {}) });
    if (res.status === 401) {
        logout();
        return;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Error de solicitud");
    return data;
}
function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "/login.html";
}
function checkAuth(allowedRoles = []) {
    if (!state.token || !state.user) {
        window.location.href = "/login.html";
        return false;
    }
    if (allowedRoles.length && !allowedRoles.includes(state.user.role)) {
        window.location.href = "/";
        return false;
    }
    return true;
}
function initProfile() {
    if (!state.user) return;
    const nameEl = document.getElementById("profileName");
    const codeEl = document.getElementById("profileCode");
    const roleEl = document.getElementById("profileRole");
    if (nameEl) nameEl.textContent = state.user.name;
    if (codeEl) codeEl.textContent = state.user.matricula || state.user.email;
    if (roleEl) {
        roleEl.textContent = state.user.role;
        roleEl.className = `role-pill ${roleClass(state.user.role)}`;
    }
}
document.addEventListener("DOMContentLoaded", () => {
    initProfile();
    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) logoutBtn.addEventListener("click", logout);
});