# Personal OS

Ứng dụng quản lý công việc, mục tiêu, nhật ký cảm xúc và tổng kết cá nhân theo phong cách **Microsoft Fluent Design 2** & **Material 3**, chạy hoàn toàn **local trên Windows** với dữ liệu lưu trực tiếp vào SQLite trên máy tính của bạn (`data\todo.db`).

## Tính năng nổi bật
- **Kéo-thả tác vụ giữa các Danh sách**: Kéo tác vụ từ vùng *Danh sách* hoặc *Bảng* và thả thẳng vào bất kỳ danh sách nào (hoặc *Ngày của tôi*, *Quan trọng*, *Đã lập kế hoạch*, *Tác vụ*) ở thanh điều hướng bên trái.
- **Sửa nhanh ngay tại thanh bên trái**: Di chuột hoặc chuột phải vào tên danh sách ở thanh bên trái để đổi tên trực tiếp (`✎` hoặc double-click), đổi icon, màu sắc, hình nền, hoặc chuyển thư mục (`⋯`) mà không cần mở sang tab đó.
- **Hình nền toàn trang (Full-Pane Custom Backgrounds)**: Chọn bộ hình nền Fluent/cảnh quan có sẵn (*Aurora, Sunset, Ocean, Forest, Mountains, Night, Waves*) hoặc tải ảnh bất kỳ từ máy tính cho từng danh sách và cả danh mục thông minh (`🎨`), kết hợp thẻ kính mờ Fluent Acrylic dễ đọc.
- **Thư mục (Folders) & Deadline từng Bước con**: Gom nhiều danh sách vào thư mục, đặt hạn chót riêng cho từng bước con và tự cảnh báo khi vượt deadline cha.
- **Cài đặt tập trung (`⚙ Cài đặt`)**: Đổi Chủ đề Sáng/Tối, Ngôn ngữ Việt/Anh, NLP thông minh, Âm thanh hoàn thành, Cài đặt PWA, Sao lưu/Khôi phục JSON.
- **4 Chế độ xem & NLP song ngữ**: **Danh sách (List)**, **Bảng (Board)**, **Lịch (Calendar)**, **Tiến độ (Timeline)** kèm bộ phân tích ngôn ngữ tự nhiên Việt/Anh 100% local.

## Cách mở nhanh trên Windows
- Nhấp đúp biểu tượng **Personal OS** trên **Desktop** hoặc **Start Menu** sau khi cài đặt bằng `PersonalOS-Setup.exe`.
- Nếu chạy từ mã nguồn: mở trực tiếp [`Start-ToDo.vbs`](Start-ToDo.vbs) / [`Start-ToDo.bat`](Start-ToDo.bat).
- Server local chạy tại `http://127.0.0.1:8765` và mở cửa sổ dạng app độc lập qua Edge / Chrome.
