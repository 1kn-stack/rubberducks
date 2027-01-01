// 시간마다 불리는 주소(/api/tick/8 ~ /api/tick/21, 한국 시각). 무료 Vercel은 예약 하나가 하루 한 번만 돌 수 있어 시각마다 하나씩 둔다.
// 지금이 운영진이 정한 시각인지는 notify.js가 시계로 확인한다
module.exports = require('../notify');
