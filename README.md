# travel-platform: Travel Sphere의 웹, 서버, Android 앱

> 웹(React)과 Android 앱이 하나의 Node.js 서버와 MySQL을 함께 쓰는 여행 계획·채팅 서비스의 코드입니다.

**포트폴리오 PDF:** [Travel Sphere 포트폴리오 보기](https://drive.google.com/file/d/1aZzBDxMfVpkDcgtCaGSQ6Lq-m5SLxGck/view?usp=sharing) (AWS 배포·문제 해결·Docker 구성·장애 시험, 16장)

![CI](https://github.com/hyeonu8745/travel-platform/actions/workflows/ci.yml/badge.svg)

프로젝트 소개: [Travel_Sphere](https://github.com/hyeonu8745/Travel_Sphere) · 배포 구성: [travel-platform-aws](https://github.com/hyeonu8745/travel-platform-aws)

| 웹 | Android 앱 |
|---|---|
| ![웹 홈 화면](docs/images/web-home.png) | ![Android 앱 화면](docs/images/app.png) |

## 구조

| 폴더 | 내용 | 기술 |
|---|---|---|
| `backend` | REST API, 실시간 채팅 | Node.js 22, Express 5, Socket.IO 4, Sequelize 6, MySQL 8 |
| `frontend` | 웹 화면 | React 19, Vite, Google Maps |
| `app` | Android 앱 (Android 15 이상) | Java, Retrofit, Socket.IO, Google Maps |
| `travel_db.sql` | 2025년 제출 당시의 테이블 구조 | MySQL |

서버는 `routes → controllers → services → repositories → models` 순서로 나눴습니다. 테이블은 서버를 처음 켤 때 만들어집니다.

## 채팅이 처리되는 순서

1. 연결할 때 JWT를 확인합니다. 토큰이 잘못됐으면 연결하지 않습니다.
2. 방에 들어가면 최근 메시지 50개를 보내고, 이전 방에서는 나오게 합니다.
3. 메시지는 DB에 저장한 다음 같은 방 사람들에게 보냅니다. 방 참여자가 아니면 읽거나 보낼 수 없습니다.

방은 누구나 들어갈 수 있는 공개 채팅입니다. 들어가면 참여자가 됩니다.

## 주요 API

| 주소 | 내용 | 로그인 |
|---|---|---|
| `POST /api/auth/register`, `/login` | 회원가입, 로그인 | |
| `GET /api/auth/check/:field` | 이메일·아이디·닉네임 중복 확인 | |
| `GET /api/auth/profile` | 내 정보 | 필요 |
| `GET /api/posts`, `POST /api/posts` | 글 목록·검색, 글쓰기(사진) | 쓰기만 |
| `GET /api/trips`, `POST /api/trips` | 여행 코스 목록, 저장 | 쓰기만 |
| `GET /api/chatrooms/:id/messages` | 채팅 내용 | 참여자만 |
| `/api/admin/*` | 이용 정지, 글·채팅방 삭제 | 관리자 |
| `GET /health` | DB 연결까지 확인 | |

소켓 이벤트: 보내기 `joinRoom`, `sendMessage` / 받기 `roomJoined`, `newMessage`, `notification`, `chatError`

## 실행 방법 (Windows cmd)

준비물: Node.js 22, MySQL 8. 앱은 Android Studio.

MySQL에 빈 DB와 사용자를 만듭니다. 비밀번호는 바꿔서 쓰세요.

```sql
CREATE DATABASE travel_db CHARACTER SET utf8mb4;
CREATE USER 'travel'@'localhost' IDENTIFIED BY 'change_me';
GRANT ALL ON travel_db.* TO 'travel'@'localhost';
```

서버:

```
git clone https://github.com/hyeonu8745/travel-platform.git
cd travel-platform\backend
copy .env.example .env
notepad .env
npm ci
npm start
```

웹은 새 cmd 창에서 실행하고 http://localhost:5173 으로 접속합니다.

```
cd travel-platform\frontend
copy .env.example .env
npm ci
npm run dev
```

앱은 Android Studio에서 `app` 폴더를 열고, `local.properties`에 `GOOGLE_API_KEY=` 줄을 추가한 뒤 에뮬레이터로 실행합니다.

MySQL 없이 한 번에 띄우려면 [travel-platform-aws](https://github.com/hyeonu8745/travel-platform-aws)의 Docker Compose를 쓰면 됩니다.

## 테스트

서버를 실제로 띄워 HTTP와 소켓으로 확인하는 통합 테스트 17개입니다. GitHub Actions에서 MySQL 8.4로 실행하고, 웹과 Android 앱도 빌드합니다. PC에서 돌릴 때는 `.env`에 **비어 있는 테스트용 DB**를 지정하세요.

```
cd backend
npm test
```

## 만든 방식

2025년에는 Gemini로 코드를 작성했고, 문제가 많아 직접 실행하고 고치면서 완성했습니다. 2026년 12월에는 Claude로 코드를 점검해 고치고 테스트를 추가했습니다. 고친 문제와 한계는 [Travel_Sphere](https://github.com/hyeonu8745/Travel_Sphere)에 정리했습니다.
