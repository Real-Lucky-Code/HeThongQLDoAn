# QLDoAn - Hệ Thống Quản Lý Đồ Án

## Overview

QLDoAn là nền tảng quản lý đồ án được xây dựng bằng **Node.js + Express (Backend)** và **React (Frontend)**, hỗ trợ giáo viên, học sinh và admin quản lý lớp học, bài tập, nhận xét và giao tiếp thời gian thực.

## Features

* Quản lý người dùng (Admin, Giáo viên, Học sinh)
* Quản lý lớp học & nhóm học tập
* Giao bài tập & nộp bài (upload tệp)
* Nhận xét & bình luận (Comments)
* Thông báo & lịch sử hoạt động (real-time)
* Xác thực người dùng (JWT + bcrypt)
* Import/Export dữ liệu (Excel)
* Dashboard thống kê (Admin, Teacher, Student)

## Tech Stack

* **Backend:** Node.js, Express.js, MSSQL, Socket.io, Multer
* **Frontend:** React 19, React Router, Axios, Bootstrap 5, Socket.io Client
* **Authentication:** JWT, bcrypt
* **Database:** SQL Server

## Highlights

* Áp dụng **MVC Pattern** cho Backend
* Tích hợp **real-time notification & chat** qua Socket.io
* **Component-based** Frontend với React Hooks
* Xử lý file upload & Excel import
* Giao diện responsive với Bootstrap 5

## Prerequisites

* **Node.js** v16 trở lên
* **npm** v7 trở lên
* **SQL Server** 2019 hoặc cao hơn
* **Visual Studio Code** hoặc editor tương tự

## Local Setup

1. **Clone repository:**
   ```bash
   git clone <repository-url>
   cd HeThongQLDoAn
   ```

2. **Cài đặt Backend:**
   ```bash
   cd QLDoAn
   npm install
   ```

3. **Cấu hình database** trong file `.env`:
   ```env
   PORT=5000
   DB_USER=<your-db-user>
   DB_PASSWORD=<your-db-password>
   DB_SERVER=<your-server>
   DB_DATABASE=qldoan
   JWT_SECRET=<your-secret-key>
   ```

4. **Migration database:**
   ```bash
   node migrate-passwords.js
   ```

5. **Chạy Backend:**
   ```bash
   node server.js
   ```

6. **Cài đặt & chạy Frontend** (terminal khác):
   ```bash
   cd QLDoAn_UI/qldoan-ui
   npm install
   npm start
   ```

Truy cập ứng dụng tại: `http://localhost:3000` (Frontend) và `http://localhost:5000` (Backend API)


## Author

* Trần Bảo Thiệt - Fullstack Developer

