# ✈️ Travel Sphere — Full Stack Travel Platform (Local)

> **Web + Android 통합 여행 플랫폼 · 로컬 개발 버전**
> 팀 프로젝트 · 2025년 · 2학년 2학기

> 🌐 AWS 배포 버전: [travel-platform-aws](https://github.com/hyeonu8745/travel-platform-aws)

---

## 📌 프로젝트 소개

여행 계획·실시간 채팅·후기 공유 기능을 갖춘 **Web + Android 통합 여행 플랫폼**이다.

Node.js 백엔드, React 웹, Android(Java, MVVM) 앱을 하나의 시스템으로 통합하고, Socket.IO 기반 실시간 그룹 채팅과 Google Maps 여행 일정 시각화를 구현하였다. 이 레포는 **로컬 개발 환경** 기준이며, 클라우드 배포 버전은 [travel-platform-aws](https://github.com/hyeonu8745/travel-platform-aws)를 참고한다.

---

## 🛠 Tech Stack

### Backend
![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?style=flat-square&logo=socket.io&logoColor=white)
![Sequelize](https://img.shields.io/badge/Sequelize-52B0E7?style=flat-square&logo=sequelize&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-000000?style=flat-square&logo=json-web-tokens&logoColor=white)

### Frontend
![React](https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)

### Android (Java)
![Android](https://img.shields.io/badge/Android_Java-3DDC84?style=flat-square&logo=android&logoColor=white)
![Retrofit](https://img.shields.io/badge/Retrofit-48B983?style=flat-square)

### Database
![MySQL](https://img.shields.io/badge/MySQL_Local-4479A1?style=flat-square&logo=mysql&logoColor=white)

---

## 🏗️ 시스템 아키텍처 (로컬)

```
┌─────────────────┐     ┌──────────────────────┐
│   React Web     │     │   Android App (Java)  │
│  (Vite, :5173)  │     │  MVVM + LiveData       │
└────────┬────────┘     └──────────┬─────────────┘
         │ REST / WebSocket        │ Retrofit
         └──────────┬──────────────┘
                    ▼
         ┌──────────────────────────┐
         │  Node.js + Express       │
         │  + Socket.IO (:3000)     │
         │  + Sequelize ORM         │
         └──────────┬───────────────┘
                    ▼
         ┌──────────────────────────┐
         │   MySQL (localhost:3306) │
         └──────────────────────────┘
```

---

## ⚡ 주요 기능

| 기능 | 설명 |
| --- | --- |
| 🗺️ 스마트 여행 플래너 | Google Maps API 기반 여행 경로·일정 시각화 |
| 💬 실시간 그룹 채팅 | Socket.IO 기반 채팅방 생성·참여·메시지 송수신 |
| 📸 여행 커뮤니티 | 후기 게시글 + 이미지 업로드 + 댓글 |
| 🔑 통합 인증 | JWT 기반 로그인, Web ↔ Android 계정 공유 |
| 📱 크로스 플랫폼 | Web과 Android에서 동일 계정·데이터 연동 |

---

## 🗃️ ERD

```
user ─────┬──── trips ──── trip_days ──── day_stops
          │     (여행)      (날짜)         (경유지·좌표)
          │
          ├──── post ──── comment
          │     (게시글)   (댓글)
          │     └── board (게시판 분류)
          │
          └──── chatroommember ──── chatroom ──── message
                                    (채팅방)       (메시지)
```

---

## 📁 프로젝트 구조

```
travel-platform/
├── frontend/              # React Web (Vite)
│   └── src/
│       ├── pages/         # 라우팅 단위 페이지
│       ├── components/    # 재사용 컴포넌트
│       ├── context/       # Context API 전역 상태
│       └── hooks/         # 커스텀 훅
│
├── backend/               # Node.js API 서버
│   └── src/
│       ├── controllers/   # 요청 처리
│       ├── services/      # 비즈니스 로직
│       ├── repositories/  # DB 접근 (Sequelize)
│       └── config/        # DB·환경 설정
│
├── app/                   # Android (Java, MVVM)
│   └── MVVM + Retrofit + Maps SDK (Java 버전)
│
├── travel_db.sql          # 테이블 DDL
└── travel_db_dump.sql     # 전체 데이터 덤프
```

---

## 💬 Socket.IO 실시간 채팅 구조

```javascript
// 서버 (Node.js)
io.on('connection', (socket) => {
    socket.on('joinRoom', ({ roomId, userId }) => {
        socket.join(roomId);
    });
    socket.on('sendMessage', async ({ roomId, userId, content }) => {
        await Message.create({ roomId, userId, content });
        io.to(roomId).emit('receiveMessage', { userId, content });
    });
    socket.on('leaveRoom', ({ roomId }) => {
        socket.leave(roomId);
    });
});
```

---

## 📱 Android MVVM 구조 (Java)

```
UI Layer (Activity / Fragment)
    ↕ LiveData observe
ViewModel Layer
    ↕ Repository call
Repository Layer
    ↕ Retrofit (HTTP)
Remote Data Source (Node.js API)
```

---

## 🚀 실행 방법

### Backend

```bash
cd backend
npm install
cp .env.example .env   # DB URL, JWT_SECRET 설정
npm run dev            # localhost:3000
```

### Frontend

```bash
cd frontend
npm install
npm run dev            # localhost:5173
```

### Android

1. Android Studio에서 `/app` 폴더 열기
2. `local.properties`에 Google API Key 추가

```
GOOGLE_API_KEY=YOUR_MAPS_API_KEY
```

3. Sync → Run ▶

---

## 📡 API Reference

### 인증
```
POST /auth/register    회원가입
POST /auth/login       로그인 (JWT 발급)
GET  /auth/me          내 정보 조회
```

### 여행
```
GET    /trips          여행 목록
POST   /trips          여행 생성
GET    /trips/:id      여행 상세
PUT    /trips/:id      여행 수정
DELETE /trips/:id      여행 삭제
```

### 게시글
```
GET  /posts            게시글 목록
POST /posts            게시글 작성 (multipart)
```

### Socket.IO 이벤트
```
joinRoom       채팅방 참여
sendMessage    메시지 전송
receiveMessage 메시지 수신
leaveRoom      채팅방 나가기
```

---

## 🛡️ 보안 가이드

- Google API Key: `.gitignore` 필수
- JWT Secret: `.env` 파일에만 저장
- 파일 업로드 시 MIME type 검증
- Sequelize Param Binding으로 SQL Injection 방지

---

## 🌐 AWS 배포 버전

이 레포는 **로컬 개발 환경** 기준입니다.
AWS EC2 + RDS + Nginx + PM2로 배포한 버전은 아래 레포를 참고하세요.

👉 [travel-platform-aws](https://github.com/hyeonu8745/travel-platform-aws)

---

> 📧 jihyeonu910@gmail.com · 🔗 [github.com/hyeonu8745](https://github.com/hyeonu8745)
