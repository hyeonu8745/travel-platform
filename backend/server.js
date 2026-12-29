const dotenv = require('dotenv');
dotenv.config();

const app = require('./src/app');
const db = require('./src/config/db');
const http = require('http');
const { Server } = require('socket.io');
const chatService = require('./src/services/chat.service');
const { verifyToken } = require('./src/middlewares/auth.middleware');
const UnauthorizedError = require('./src/errors/unauthorized.error');
const ValidationError = require('./src/errors/validation.error');
const allowedOrigins = require('./src/config/cors');

if (!process.env.JWT_SECRET_KEY) {
    console.error('❌ JWT_SECRET_KEY 환경변수가 없습니다. .env를 확인하세요.');
    process.exit(1);
}

const PORT = process.env.PORT || 3000;
const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST"]
    }
});

// Express 앱 전역에서 io 객체를 사용할 수 있도록 설정
app.set('io', io);

// 1. Socket.io 인증 미들웨어
io.use(async (socket, next) => {
    const token = socket.handshake.query.token;
    try {
        if (!token) {
            return next(new UnauthorizedError("인증 토큰이 제공되지 않았습니다."));
        }
        const user = await verifyToken(token);
        socket.user = user;
        next();
    } catch (error) {
        console.error("Socket 인증 실패:", error.message);
        next(new UnauthorizedError("유효하지 않거나 만료된 토큰입니다."));
    }
});

// 2. 메인 Socket.io 이벤트 핸들러
io.on('connection', (socket) => {
    console.log(`[Socket Connected] User ID: ${socket.user.user_id}, Socket ID: ${socket.id}`);

    // A. 채팅방 입장 (join)
    socket.on('joinRoom', async (id) => {
        const userId = socket.user.user_id;
        const roomId = Number(id);
        
        try {
            await chatService.joinChatroom(roomId, userId);
            
            // ⭐️ [핵심 추가] 메시지 목록 조회 로직
            const messages = await chatService.getMessages(roomId, userId);
            
            // 메시지 데이터 포맷팅 (안전하게 변환)
            let messagePayloads = [];
            if (messages && messages.length > 0) {
                messagePayloads = messages.map(msg => {
                    const plainMsg = (typeof msg.toJSON === 'function') ? msg.toJSON() : msg;
                    const senderData = plainMsg.Sender || {};
                    return {
                        id: plainMsg.message_id,
                        content: plainMsg.content,
                        createdAt: plainMsg.created_at,
                        sender: {
                            id: senderData.user_id || plainMsg.user_id,
                            nickname: senderData.nickname || 'Unknown'
                        }
                    };
                });
            }

            // 화면에는 방이 하나만 보이므로, 이전 방에서는 나온다.
            // (나오지 않으면 다른 방 메시지가 지금 방에 섞여 보인다)
            for (const joined of socket.rooms) {
                if (joined !== socket.id && joined !== roomId) socket.leave(joined);
            }
            socket.join(roomId); // 방 접속
            console.log(`User ${userId} joined room ${roomId}. Loaded ${messagePayloads.length} messages.`);
            
            // ⭐️ [핵심 수정] 메시지 목록도 함께 전송
            socket.emit('roomJoined', { 
                roomId, 
                messages: messagePayloads 
            });
            
            // 다른 사람들에게 알림
            socket.to(roomId).emit('notification', {
                type: 'join',
                message: `${socket.user.nickname}님이 입장했습니다.`
            });

        } catch (error) {
            console.error("joinRoom Error:", error);
            socket.emit('chatError', { message: error.message });
        }
    });

    // B. 소켓으로 직접 메시지 보낼 때
    socket.on('sendMessage', async (payload) => {
        const userId = socket.user.user_id;
        try {
            // 클라이언트가 보낸 값은 비어 있을 수 있다. try 밖에서 꺼내면 서버가 통째로 꺼진다.
            const { roomId: id, content } = payload || {};
            const roomId = Number(id);
            if (typeof content !== 'string' || content.trim() === '') {
                throw new ValidationError('메시지 내용을 입력하세요.');
            }

            const savedMessage = await chatService.saveMessage(roomId, userId, content);
            const plainMessage = savedMessage.toJSON();

            const messagePayload = {
                id: plainMessage.message_id,
                content: plainMessage.content,
                createdAt: plainMessage.created_at,
                sender: {
                    id: plainMessage.Sender.user_id,
                    nickname: plainMessage.Sender.nickname
                },
            };
            
            io.to(roomId).emit('newMessage', messagePayload);

        } catch (error) {
            socket.emit('chatError', { message: error.message });
        }
    });

    // C. 연결 해제
    socket.on('disconnect', () => {
        console.log(`[Socket Disconnected] User ID: ${socket.user.user_id}`);
    });
});

// 서버 시작 함수
const startServer = async () => {
    await db.connectDB();
    const models = require('./src/models/index');
    const { Board } = models;

    // 없는 테이블만 만든다. alter: true 는 켤 때마다 UNIQUE 인덱스를 또 만들어서,
    // 재시작이 쌓이면 테이블당 64개 제한에 걸려 서버가 켜지지 않는다.
    await models.sequelize.sync();
    console.log("✅ 데이터베이스 동기화 완료.");

    try {
        const defaultBoards = [
            { board_id: 1, board_name: '자유 게시판' },
            { board_id: 2, board_name: '여행 후기' },
            { board_id: 3, board_name: '질문과 답변' },
            { board_id: 4, board_name: '📌 공지사항' },
        ];
        for (const board of defaultBoards) {
            await Board.findOrCreate({
                where: { board_id: board.board_id },
                defaults: { board_name: board.board_name }
            });
        }
        console.log('✅ 기본 게시판 데이터 확인/생성 완료.');
    } catch (error) {
        console.error('❌ 기본 게시판 생성 중 오류 발생:', error);
    }

    server.listen(PORT, () => {
        console.log(`🚀 Server running at http://localhost:${PORT}`);
        console.log(`💬 Socket.io ready on port ${PORT}`);
    });
};

// PM2, Docker가 서버를 멈출 때 처리 중인 요청을 마치고 DB 연결을 닫는다.
const shutdown = (signal) => {
    console.log(`${signal} 수신, 서버를 종료합니다.`);
    setTimeout(() => process.exit(1), 10000).unref();
    io.close(async () => {
        await db.sequelize.close();
        process.exit(0);
    });
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

startServer();
