import { apiClient, setAuthToken } from "./apiClient";

let currentUser = null;
let initialized = false;
let refreshPromise = null;
const listeners = new Set();

function toLegacyUserShape(user) {
  if (!user) return null;
  return {
    uid: user.id || user._id,
    displayName: user.name,
    email: user.email,
    role: user.role,
  };
}

function notifyAuthState() {
  for (const callback of listeners) {
    callback(currentUser);
  }
}

async function refreshAuthState() {
  if (refreshPromise) {
    return refreshPromise;
  }

  const token = localStorage.getItem("nn_token");
  refreshPromise = apiClient
    .get("/auth/me")
    .then((response) => {
      if (token !== localStorage.getItem("nn_token")) return currentUser;
      currentUser = toLegacyUserShape(response.data.user);
      initialized = true;
      notifyAuthState();
      return currentUser;
    })
    .catch(() => {
      if (token !== localStorage.getItem("nn_token")) return currentUser;
      currentUser = null;
      initialized = true;
      notifyAuthState();
      return null;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

export function setAuthenticatedUser(user) {
  currentUser = toLegacyUserShape(user);
  initialized = true;
  notifyAuthState();
}

export const auth = {
  get currentUser() {
    return currentUser;
  },
  onAuthStateChanged(callback) {
    listeners.add(callback);
    if (initialized) callback(currentUser);
    else if (!localStorage.getItem("nn_token")) setAuthenticatedUser(null);
    else {
      refreshAuthState().catch(() => null);
    }

    return () => listeners.delete(callback);
  },
  async signOut() {
    setAuthToken(null);
    currentUser = null;
    initialized = true;
    notifyAuthState();
  },
};


window.addEventListener("session-expired", () => setAuthenticatedUser(null));
