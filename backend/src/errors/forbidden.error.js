const BaseError = require('./base.error');

/**
 * 리소스에 접근할 권한이 없을 때 (HTTP 403 Forbidden) 발생하는 에러 클래스입니다.
 */
class ForbiddenError extends BaseError {
    constructor(resource = '해당 작업') {
        // 완성된 문장이면 그대로, 이름만 오면 문장으로 만든다.
        const message = resource.endsWith('.') ? resource : `${resource}을(를) 수행할 권한이 없습니다.`;
        super(403, message); // 403 코드를 고정
    }
}

module.exports = ForbiddenError;
