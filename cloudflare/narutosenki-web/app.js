const API = "https://narutosenki-v2-fix.mlbbat.workers.dev";
const TOKEN_KEY = "narutosenki_token";
let mode = "login";
let currentAccount = null;

const modal = document.getElementById("authModal");
const form = document.getElementById("accountForm");
const statusEl = document.getElementById("status");
const submit = document.getElementById("submit");
const authView = document.getElementById("authView");
const profileView = document.getElementById("profileView");

function setStatus(message, ok = false) {
  statusEl.textContent = message;
  statusEl.className = "status" + (ok ? " ok" : "");
}

function setMode(nextMode) {
  mode = nextMode;
  document.querySelectorAll(".auth-tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.mode === mode);
  });
  submit.innerHTML = mode === "register" ? "CREATE ACCOUNT <span>↗</span>" : "LOGIN <span>↗</span>";
  document.getElementById("password").autocomplete = mode === "register" ? "new-password" : "current-password";
  setStatus("");
}

function openModal() {
  modal.hidden = false;
  document.body.classList.add("modal-open");
  if (currentAccount) showProfile(currentAccount);
  else {
    authView.hidden = false;
    profileView.hidden = true;
    setMode("login");
    setTimeout(() => document.getElementById("username").focus(), 30);
  }
}

function closeModal() {
  modal.hidden = true;
  document.body.classList.remove("modal-open");
}

document.querySelectorAll("[data-open-account]").forEach((button) => button.addEventListener("click", openModal));
document.getElementById("accountOpen").addEventListener("click", openModal);
document.getElementById("modalClose").addEventListener("click", closeModal);
document.querySelectorAll("[data-close-modal]").forEach((el) => el.addEventListener("click", closeModal));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modal.hidden) closeModal();
});
document.querySelectorAll(".auth-tab").forEach((button) => button.addEventListener("click", () => setMode(button.dataset.mode)));

document.getElementById("themeToggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  document.querySelector('meta[name="theme-color"]').content = next === "dark" ? "#090909" : "#f4f1e8";
});

function displayValue(value, fallback = "0") {
  return value === undefined || value === null || value === "" ? fallback : String(value);
}

function showProfile(account) {
  if (!account || typeof account !== "object") return;
  currentAccount = account;
  authView.hidden = true;
  profileView.hidden = false;
  document.getElementById("welcome").textContent = displayValue(account.username, "PLAYER").toUpperCase();
  document.getElementById("profileName").textContent = displayValue(account.username, "—");
  document.getElementById("profileGroup").textContent = displayValue(account.group_id ?? account.groupId);
  document.getElementById("profileId").textContent = displayValue(account.id, "—");
  document.getElementById("profilePwr").textContent = displayValue(account.pwr ?? account.power);
  document.getElementById("profilePts").textContent = displayValue(account.pts ?? account.point);
  document.getElementById("profileCoins").textContent = displayValue(account.coins ?? account.coin);
  document.getElementById("accountOpen").textContent = account.username.toUpperCase();
}

function clearProfile() {
  currentAccount = null;
  localStorage.removeItem(TOKEN_KEY);
  authView.hidden = false;
  profileView.hidden = true;
  document.getElementById("accountOpen").textContent = "LOGIN / REGISTER";
}

async function apiRequest(path, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok) throw new Error(data.error || "Request failed. Please try again.");
  return data;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  submit.disabled = true;
  setStatus(mode === "register" ? "Creating your account…" : "Signing in…");
  const body = {
    username: document.getElementById("username").value.trim(),
    password: document.getElementById("password").value,
  };

  try {
    const data = await apiRequest("/api/" + mode, {
      method: "POST",
      body: JSON.stringify(body),
    });

    if (mode === "register") {
      setMode("login");
      document.getElementById("password").value = "";
      setStatus("Account created. Sign in with your new account.", true);
      return;
    }

    localStorage.setItem(TOKEN_KEY, data.token);
    showProfile(data.account);
    setStatus("");
  } catch (error) {
    setStatus(error.message || "Unable to connect to the account server.");
  } finally {
    submit.disabled = false;
  }
});

async function checkSession() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return;
  try {
    const data = await apiRequest("/api/me", {
      method: "GET",
      headers: { authorization: "Bearer " + token },
    });
    showProfile(data.account);
  } catch {
    clearProfile();
  }
}

document.getElementById("logout").addEventListener("click", () => {
  clearProfile();
  document.getElementById("password").value = "";
  setMode("login");
  closeModal();
});

checkSession();
