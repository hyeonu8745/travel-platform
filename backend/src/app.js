require('dotenv').config(); 
const express = require('express');
const bodyParser = require('body-parser'); 
const cors = require('cors');

const app = express();

const router = require('./routes/index'); 
const errorMiddleware = require('./middlewares/error.middleware'); 
const NotFoundError = require('./errors/notFound.error'); 
const { sequelize } = require('./config/db');

// 0. CORS: 허용할 주소는 환경변수로 받는다. (쉼표로 여러 개)
const allowedOrigins = require('./config/cors');
app.use(cors({
    origin: allowedOrigins,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
}));

// 1. 기본 미들웨어 설정
// Multer 사용 시 FormData 파싱을 위해 bodyParser.json()과 urlencoded()는 필요하지만,
// 파일 데이터 자체는 Multer가 처리합니다.
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// ⭐️ 파일 업로드 기능 추가: uploads 폴더를 /uploads 경로로 정적 제공 ⭐️
// 이 미들웨어는 Multer 미들웨어 이전에 위치해야 합니다.
app.use('/uploads', express.static('uploads', {
    setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
}));

// 2. 헬스 체크 라우트
app.get('/', (req, res) => {
    res.send('Community API Server is Running!');
});

// DB까지 연결돼 있어야 정상으로 본다. (배포 확인, 컨테이너 헬스 체크용)
app.get('/health', async (req, res) => {
    try {
        await sequelize.authenticate();
        res.json({ status: 'ok' });
    } catch (error) {
        res.status(503).json({ status: 'db_unavailable' });
    }
});

// 3. 최종 라우터 연결 (인증, 게시판, 채팅)
app.use('/api', router); 

// 4. 잘못된 경로(404) 처리 미들웨어
app.use((req, res, next) => {
    next(new NotFoundError(`경로 ${req.originalUrl}`)); 
});

// 5. 최종 에러 핸들러 등록
app.use(errorMiddleware); 

module.exports = app;
