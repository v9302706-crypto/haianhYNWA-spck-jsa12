import { firebaseConfig, isFirebaseConfigured } from "./firebase-config.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const FIREBASE_VERSION = "11.6.0";
const loginIcon = `
  <svg class="google-g" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24z"/>
    <path fill="#FBBC05" d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"/>
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"/>
  </svg>`;

const signOutIcon = `
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;

const mobileMenu = $("#mobile-menu");
const menuToggle = $(".menu-toggle");
const noticeDialog = $("#notice-dialog");
const noticeTitle = $("#notice-title");
const noticeText = $("#notice-text");

let auth = null;
let authApi = null;
let provider = null;
let currentUser = null;
let authUnavailable = false;
let signingIn = false;

/* ---------- Notification dialog ---------- */

function openNotice(title, message) {
  if (!noticeDialog) return;
  noticeTitle.textContent = title;
  noticeText.textContent = message;

  if (typeof noticeDialog.showModal === "function") {
    if (!noticeDialog.open) noticeDialog.showModal();
  } else {
    window.alert(`${title}\n\n${message}`);
  }
}

if (noticeDialog) {
  noticeDialog.addEventListener("click", (event) => {
    if (event.target === noticeDialog) noticeDialog.close();
  });
  $$("[data-close-dialog]", noticeDialog).forEach((button) => {
    button.addEventListener("click", () => noticeDialog.close());
  });
}

/* ---------- Mobile navigation ---------- */

function setMenu(open) {
  if (!mobileMenu || !menuToggle) return;

  mobileMenu.hidden = !open;
  menuToggle.classList.toggle("is-open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Đóng menu" : "Mở menu");
}

if (menuToggle && mobileMenu) {
  menuToggle.addEventListener("click", () => {
    setMenu(mobileMenu.hidden);
  });

  mobileMenu.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a")) setMenu(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !mobileMenu.hidden) {
      setMenu(false);
      menuToggle.focus();
    }
  });

  document.addEventListener("pointerdown", (event) => {
    if (mobileMenu.hidden) return;
    if (event.target instanceof Element && !event.target.closest(".site-header")) {
      setMenu(false);
    }
  });

  const desktopQuery = window.matchMedia("(min-width: 961px)");
  const closeOnDesktop = (event) => {
    if (event.matches) setMenu(false);
  };
  if (typeof desktopQuery.addEventListener === "function") {
    desktopQuery.addEventListener("change", closeOnDesktop);
  } else if (typeof desktopQuery.addListener === "function") {
    desktopQuery.addListener(closeOnDesktop);
  }
}

/* ---------- Auth UI ---------- */

function renderAuth() {
  $$("[data-auth-slot]").forEach((slot) => {
    slot.replaceChildren();

    if (currentUser) {
      const name =
        (currentUser.displayName && currentUser.displayName.trim()) ||
        (currentUser.email && currentUser.email.split("@")[0]) ||
        "Khách";

      const chip = document.createElement("div");
      chip.className = "user-chip";

      const avatar = document.createElement("span");
      avatar.className = "user-avatar";
      avatar.setAttribute("aria-hidden", "true");

      if (currentUser.photoURL && /^https:\/\//.test(currentUser.photoURL)) {
        const photo = document.createElement("img");
        photo.src = currentUser.photoURL;
        photo.alt = "";
        photo.width = 32;
        photo.height = 32;
        photo.referrerPolicy = "no-referrer";
        avatar.append(photo);
      } else {
        avatar.textContent = name.charAt(0).toUpperCase();
      }

      const nameEl = document.createElement("span");
      nameEl.className = "user-name";
      nameEl.textContent = name;
      nameEl.title = name;

      const signOutButton = document.createElement("button");
      signOutButton.type = "button";
      signOutButton.className = "signout-btn";
      signOutButton.dataset.signout = "";
      signOutButton.title = "Đăng xuất";
      signOutButton.setAttribute("aria-label", `Đăng xuất khỏi tài khoản ${name}`);
      signOutButton.innerHTML = `${signOutIcon}<span>Đăng xuất</span>`;

      chip.append(avatar, nameEl, signOutButton);
      slot.append(chip);
      return;
    }

    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn-google";
    button.dataset.login = "";
    button.disabled = signingIn;
    button.innerHTML = loginIcon;
    const label = document.createElement("span");
    label.textContent = signingIn ? "Đang mở Google…" : "Đăng nhập bằng Google";
    button.append(label);
    slot.append(button);
  });
}

/* ---------- Firebase Authentication ---------- */

function authErrorMessage(error) {
  switch (error && error.code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return null;
    case "auth/popup-blocked":
      return "Trình duyệt đã chặn cửa sổ đăng nhập Google. Hãy cho phép cửa sổ bật lên cho trang này rồi thử lại.";
    case "auth/unauthorized-domain":
      return "Tên miền đang chạy chưa có trong danh sách Authorized domains của Firebase. Mở Firebase Console → Authentication → Settings → Authorized domains và thêm tên miền này.";
    case "auth/operation-not-allowed":
      return "Google chưa được bật làm phương thức đăng nhập. Mở Firebase Console → Authentication → Sign-in method → Google rồi bật lên.";
    case "auth/network-request-failed":
      return "Không thể kết nối tới Firebase. Kiểm tra mạng rồi thử lại.";
    case "auth/account-exists-with-different-credential":
      return "Email này đang dùng một phương thức đăng nhập khác. Hãy đăng nhập bằng phương thức đó rồi thử lại.";
    default:
      return "Không thể đăng nhập bằng Google lúc này. Hãy thử lại sau ít phút.";
  }
}

function handleAuthError(error) {
  console.error("Firebase Auth:", error);
  const message = authErrorMessage(error);
  if (message) openNotice("Chưa đăng nhập được", message);
}

async function initFirebase() {
  if (!isFirebaseConfigured) return;

  try {
    const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
    const [appModule, authModule] = await Promise.all([
      import(`${base}firebase-app.js`),
      import(`${base}firebase-auth.js`),
    ]);

    const app = appModule.initializeApp(firebaseConfig);
    authApi = authModule;
    auth = authModule.getAuth(app);
    provider = new authModule.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    authModule.onAuthStateChanged(auth, (user) => {
      currentUser = user;
      renderAuth();
    });
  } catch (error) {
    console.error("Không khởi tạo được Firebase:", error);
    authUnavailable = true;
  }
}

async function handleLogin() {
  if (!isFirebaseConfigured) {
    openNotice(
      "Chưa cấu hình Firebase",
      "Mở js/firebase-config.js, thay các giá trị YOUR_... bằng cấu hình Web App của bạn từ Firebase Console (Project settings → Your apps). Sau đó bật Google trong Authentication → Sign-in method và thêm tên miền đang chạy vào Authorized domains."
    );
    return;
  }

  await authInitPromise;

  if (authUnavailable || !authApi || !auth) {
    openNotice(
      "Chưa thể đăng nhập",
      "Không tải được Firebase Authentication. Kiểm tra kết nối mạng, sau đó tải lại trang và thử lại."
    );
    return;
  }

  if (signingIn) return;

  signingIn = true;
  renderAuth();

  try {
    const result = await authApi.signInWithPopup(auth, provider);
    currentUser = result.user;
    renderAuth();
    setMenu(false);
  } catch (error) {
    handleAuthError(error);
  } finally {
    signingIn = false;
    renderAuth();
  }
}

async function handleLogout(button) {
  if (!authApi || !auth) return;

  button.disabled = true;

  try {
    await authApi.signOut(auth);
    currentUser = null;
    renderAuth();
  } catch (error) {
    console.error("Firebase Auth:", error);
    openNotice("Chưa đăng xuất được", "Kiểm tra kết nối mạng rồi thử lại.");
    renderAuth();
  }
}

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;

  const loginButton = event.target.closest("[data-login]");
  if (loginButton) {
    event.preventDefault();
    handleLogin();
    return;
  }

  const signOutButton = event.target.closest("[data-signout]");
  if (signOutButton) {
    event.preventDefault();
    handleLogout(signOutButton);
  }
});

renderAuth();
const authInitPromise = initFirebase();
