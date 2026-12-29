// src/constants.js

// API 서버 주소. 비어 있으면 웹과 같은 주소로 요청하고 Vite(개발)나 Nginx(배포)가 넘겨 준다.
const SERVER_URL = import.meta.env.VITE_SERVER_URL || '';

export const API_BASE_URL = `${SERVER_URL}/api`;
export const SOCKET_BASE_URL = SERVER_URL;
export const UPLOAD_BASE_URL = `${SERVER_URL}/uploads`;
export const ANNOUNCEMENT_BOARD_ID = 4;

// Vite 환경 변수에서 API 키 로드 (없으면 빈 문자열)
export const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
export const GOOGLE_MAPS_LIBRARIES = ['places'];
