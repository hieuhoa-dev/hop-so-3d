# hop-so-3d

Bản vẽ kỹ thuật 3D tương tác của một hộp số hành tinh 4:1. Trỏ vào từng chi tiết để xem kích thước, nét khuất, hình chiếu và mặt cắt A–A.

## Mở trang

Mở `index.html` bằng trình duyệt có WebGL2. Không cần cài đặt hay build, không dùng thư viện ngoài.

## Thao tác

- Trỏ hoặc chạm vào chi tiết để xem, bấm để giữ, Esc để bỏ.
- Kéo để xoay. Lăn chuột hoặc chụm hai ngón để phóng to. Phím mũi tên, `+` và `-` cũng dùng được khi hình đang được chọn.
- **Tách rời** kéo các chi tiết ra xa nhau, **Cắt nửa** cho xem bên trong, **Chạy** cho bánh răng quay.

## Các tệp

| Tệp | Nội dung |
| --- | --- |
| `index.html` | Bố cục và kiểu dáng |
| `geometry.js` | Hình học: răng thân khai, các khối, phép cắt |
| `parts.js` | Tên, kích thước, thông số và mô tả từng chi tiết |
| `viewer.js` | Dựng hình WebGL2, chú thích và tương tác |

Kích thước hình khối nằm trong `geometry.js`, còn chữ ghi kích thước trên hình 3D nằm trong `parts.js`. Khi đổi một bên, nhớ sửa cả bên kia.

## Giới hạn

Đây là mẫu minh hoạ. Vật liệu chỉ là gợi ý và chưa tính bền, không dùng để gia công.

## Nguồn

Phong cách nét dựa theo [Plotter](https://github.com/pasqualevitiello/plotter) của Pasquale Vitiello. Font Cal Sans dùng giấy phép SIL Open Font License 1.1, xem `fonts/OFL.txt`.
