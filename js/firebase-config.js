// Cấu hình Firebase Web App.
// Chép các giá trị từ object firebaseConfig của Firebase Console vào object bên dưới
// (giữ nguyên dòng "export const firebaseConfig = {" để trang đọc được cấu hình):
// Project settings (biểu tượng bánh răng) → Your apps → chọn Web app → SDK setup and configuration.
//
// Lưu ý: các giá trị dưới đây chỉ là chỗ trống. Khi còn giá trị "YOUR_...",
// nút đăng nhập vẫn hiển thị nhưng sẽ mở hướng dẫn thay vì gọi Google.
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID",
};

export const isFirebaseConfigured = Object.values(firebaseConfig).every(
  (value) => typeof value === "string" && value.length > 0 && !value.startsWith("YOUR_")
);
