// 앱 버전·업데이트 규칙 (순수 함수). 새 버전은 와이파이에서만 받고 와이파이에서만 바꾼다(계획서 v2.11).
import { DEFAULTS } from './defaults.js';

// navigator.connection.type → 'wifi' | 'mobile' | 'unknown'. 알 수 없으면 저절로 받지 않는다.
export function netKind(type) {
  if (type === 'wifi' || type === 'ethernet') return 'wifi';
  return !type || type === 'unknown' ? 'unknown' : 'mobile';
}

/**
 * 지금 새 버전을 확인할까?
 * saved: 이 폰에 저장된 앱이 온전히 있나. 처음 저장은 새로 바꾸는 것이 아니고 양도 작아서 연결만 되면 한다.
 */
export function shouldCheck({ saved, kind, manual = false, walking = false, lastCheckAt = 0, nowMs }) {
  if (walking) return false;
  if (!saved) return true;
  if (manual) return kind !== 'mobile';
  return kind === 'wifi' && nowMs - lastCheckAt >= DEFAULTS.offline.checkEverySec * 1000;
}

// '2026-12-25-ab12cd34' → '12월 25일 버전 (ab12)'
export function versionLabel(version) {
  const m = /^\d{4}-(\d{2})-(\d{2})-(\w{4})/.exec(version || '');
  return m ? `${Number(m[1])}월 ${Number(m[2])}일 버전 (${m[3]})` : '알 수 없음';
}

// 파일 목록이 쓸 만한 모양인가
export const validVersionFile = (v) => !!v && typeof v.version === 'string' && /^[\w-]+$/.test(v.version)
  && !!v.files && Object.keys(v.files).includes('index.html') && Object.values(v.files).every((x) => /^[0-9a-f]{64}$/.test(x));
