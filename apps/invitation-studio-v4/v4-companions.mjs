// Lightweight 60fps 3D-shaded clay/figurine SVG couple companion for 성우 & 소희.
// Zero external WebGL runtime (~0KB bundle overhead), safe inside KakaoTalk WebView & CSP 'self'.

export const COMPANION_POSES = Object.freeze([
  { id: 'wave', sceneIds: ['top'], label: '반가운 손인사' },
  { id: 'bow', sceneIds: ['invitation'], label: '정중한 첫인사' },
  { id: 'calendar', sceneIds: ['wedding-day'], label: '3월 6일 달력 안내' },
  { id: 'map', sceneIds: ['location'], label: '오시는 길 가이드' },
  { id: 'coffee', sceneIds: ['our-story'], label: '카페 첫 만남' },
  { id: 'camera', sceneIds: ['gallery'], label: '웨딩 스냅 촬영' },
  { id: 'celebrate', sceneIds: ['rsvp', 'accounts', 'guestbook', 'closing'], label: '축하 편지 & 꽃다발' },
]);

export const COMPANION_TMIS = Object.freeze([
  '성우 & 소희 TMI · 소개로 만난 첫날 커피숍에서 시간 가는 줄 모르고 이야기했대요 ☕',
  '예식장 팁 · 시티타워 15층 벨리스홀이에요! 오후 3시 30분에 예식이 시작돼요 ✨',
  '사진첩 팁 · 마음에 드는 웨딩 사진을 누르면 고화질로 크게 넘겨보실 수 있어요 📸',
  '교통 팁 · 부산 지하철 1·3호선 연산역 7번 출구 인근이라 대중교통으로 오시기 편해요 🚇',
  '작은 인사 · 멀리서도 가까이서도 축복해 주시는 마음 평생 잊지 않고 잘 살겠습니다 🤍',
]);

export function sceneToPoseKey(sceneId) {
  for (const pose of COMPANION_POSES) {
    if (pose.sceneIds.includes(sceneId)) return pose.id;
  }
  return 'wave';
}

function sharedDefs(uid) {
  return `<defs>
    <radialGradient id="${uid}-skin" cx="36%" cy="30%" r="68%">
      <stop offset="0%" stop-color="#fff6ef"/>
      <stop offset="58%" stop-color="#fbe1cf"/>
      <stop offset="100%" stop-color="#ebbfa4"/>
    </radialGradient>
    <radialGradient id="${uid}-hair-g" cx="32%" cy="25%" r="72%">
      <stop offset="0%" stop-color="#4e5869"/>
      <stop offset="55%" stop-color="#28313f"/>
      <stop offset="100%" stop-color="#171d26"/>
    </radialGradient>
    <radialGradient id="${uid}-hair-b" cx="34%" cy="24%" r="72%">
      <stop offset="0%" stop-color="#6b4f43"/>
      <stop offset="58%" stop-color="#3f2b23"/>
      <stop offset="100%" stop-color="#271914"/>
    </radialGradient>
    <linearGradient id="${uid}-suit" x1="20%" y1="0%" x2="85%" y2="100%">
      <stop offset="0%" stop-color="#3c5273"/>
      <stop offset="52%" stop-color="#25364f"/>
      <stop offset="100%" stop-color="#172336"/>
    </linearGradient>
    <linearGradient id="${uid}-dress" x1="20%" y1="0%" x2="80%" y2="100%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="62%" stop-color="#f4f7fc"/>
      <stop offset="100%" stop-color="#dce6f4"/>
    </linearGradient>
    <radialGradient id="${uid}-heart" cx="35%" cy="28%" r="70%">
      <stop offset="0%" stop-color="#ffb8ca"/>
      <stop offset="58%" stop-color="#f27493"/>
      <stop offset="100%" stop-color="#cf4b6d"/>
    </radialGradient>
    <radialGradient id="${uid}-shadow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#1c2c3e" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="#1c2c3e" stop-opacity="0"/>
    </radialGradient>
  </defs>`;
}

function posePropMarkup(poseKey, uid) {
  switch (poseKey) {
    case 'wave':
      return `
        <g class="v4c-float-prop v4c-heart-beat">
          <path d="M64 20c-3.2-4.8-10.2-3.2-10.2 2.4 0 5.4 10.2 10.8 10.2 10.8s10.2-5.4 10.2-10.8c0-5.6-7-7.2-10.2-2.4z" fill="url(#${uid}-heart)"/>
          <circle cx="60.5" cy="20.5" r="1.8" fill="#fff" opacity="0.76"/>
        </g>
        <g class="v4c-wave-hand-l">
          <ellipse cx="21" cy="73" rx="5.8" ry="5.1" fill="url(#${uid}-skin)" transform="rotate(-24 21 73)"/>
        </g>
        <g class="v4c-wave-hand-r">
          <ellipse cx="107" cy="72" rx="5.8" ry="5.1" fill="url(#${uid}-skin)" transform="rotate(24 107 72)"/>
        </g>`;
    case 'bow':
      return `
        <g class="v4c-twinkle">
          <path d="M64 17l1.8 4.4 4.4 1.8-4.4 1.8L64 29.4l-1.8-4.4-4.4-1.8 4.4-1.8z" fill="#ffd98e"/>
        </g>
        <ellipse cx="44" cy="95" rx="6.5" ry="4.5" fill="url(#${uid}-skin)"/>
        <ellipse cx="84" cy="95" rx="6.5" ry="4.5" fill="url(#${uid}-skin)"/>`;
    case 'calendar':
      return `
        <g class="v4c-float-prop" transform="translate(47, 80)">
          <rect x="0" y="0" width="34" height="26" rx="6" fill="#ffffff" stroke="#cbd9ea" stroke-width="1.5"/>
          <rect x="0" y="0" width="34" height="8" rx="4" fill="#4f7eb8"/>
          <text x="17" y="20.5" text-anchor="middle" font-size="10.2" font-weight="600" fill="#233a54" font-family="'V4Hahmlet', 'V4GowunBatang', serif">3.06</text>
        </g>`;
    case 'map':
      return `
        <g class="v4c-float-prop" transform="translate(52, 13)">
          <path d="M12 0C6.5 0 2 4.4 2 9.8 2 17 12 25 12 25s10-8 10-15.2C22 4.4 17.5 0 12 0z" fill="#4679b8"/>
          <circle cx="12" cy="9.5" r="4.2" fill="#ffffff"/>
        </g>
        <g transform="translate(49, 84)">
          <rect x="0" y="0" width="30" height="20" rx="5" fill="#eef5fc" stroke="#9ab8dc" stroke-width="1.4"/>
          <path d="M5 14l6-6 5 4 8-7" fill="none" stroke="#3b6ea8" stroke-width="2" stroke-linecap="round"/>
        </g>`;
    case 'coffee':
      return `
        <g transform="translate(46, 83)">
          <rect x="0" y="3" width="13" height="15" rx="3.5" fill="#ffffff" stroke="#cbb9a8" stroke-width="1.3"/>
          <rect x="1" y="6" width="11" height="5" rx="1.5" fill="#b98b68"/>
          <rect x="21" y="3" width="13" height="15" rx="3.5" fill="#ffffff" stroke="#cbb9a8" stroke-width="1.3"/>
          <rect x="22" y="6" width="11" height="5" rx="1.5" fill="#d39b82"/>
          <path class="v4c-steam v4c-steam--1" d="M6.5 1c0-3 2.2-3.2 2.2-6.4" fill="none" stroke="#d5b39e" stroke-width="1.5" stroke-linecap="round"/>
          <path class="v4c-steam v4c-steam--2" d="M27.5 1c0-3 2.2-3.2 2.2-6.4" fill="none" stroke="#d5b39e" stroke-width="1.5" stroke-linecap="round"/>
        </g>`;
    case 'camera':
      return `
        <g class="v4c-float-prop" transform="translate(48, 81)">
          <rect x="0" y="4" width="32" height="21" rx="5.5" fill="#32465f"/>
          <rect x="9" y="1" width="14" height="5" rx="2" fill="#4d688a"/>
          <circle cx="16" cy="14.5" r="6.5" fill="#dce9f8"/>
          <circle cx="16" cy="14.5" r="3.6" fill="#2d4c73"/>
          <circle class="v4c-twinkle" cx="26" cy="9" r="2.4" fill="#ffe18c"/>
        </g>`;
    default:
      return `
        <g class="v4c-twinkle">
          <path d="M64 16l1.6 3.8 3.8 1.6-3.8 1.6L64 26.8l-1.6-3.8-3.8-1.6 3.8-1.6z" fill="#ffd98e"/>
        </g>
        <g class="v4c-float-prop" transform="translate(47, 80)">
          <rect x="0" y="4" width="34" height="22" rx="5" fill="#fffaf5" stroke="#dfb9a8" stroke-width="1.4"/>
          <path d="M2 6l15 10L32 6" fill="none" stroke="#d99a88" stroke-width="1.5" stroke-linecap="round"/>
          <circle class="v4c-heart-beat" cx="17" cy="14" r="3.4" fill="url(#${uid}-heart)"/>
        </g>`;
  }
}

export function renderCompanionSvg(poseKey = 'wave', mode = 'clay', uid = 'v4c') {
  if (mode === 'mini') {
    return `<svg class="v4-companion-svg v4-companion-svg--mini" viewBox="0 0 88 64" role="img" aria-label="성우와 소희 미니 가이드">
      ${sharedDefs(uid)}
      <ellipse class="v4c-ground-shadow" cx="44" cy="58" rx="32" ry="5" fill="url(#${uid}-shadow)"/>
      <g class="v4c-couple-bob" data-pose="${poseKey}">
        <g class="v4c-groom-group">
          <g class="v4c-head-groom">
            <circle cx="30" cy="31" r="17" fill="url(#${uid}-skin)"/>
            <path d="M13 28c1-12 10-18 19-17 9 1 15 7 15 16-4-4-10-6-17-5-7 0-13 2-17 6z" fill="url(#${uid}-hair-g)"/>
            <g class="v4c-eyes-groom">
              <circle cx="25" cy="32" r="1.9" fill="#202630"/>
              <circle cx="35" cy="32" r="1.9" fill="#202630"/>
            </g>
            <ellipse cx="22" cy="36" rx="3" ry="1.7" fill="#f39ca9" opacity="0.55"/>
            <ellipse cx="38" cy="36" rx="3" ry="1.7" fill="#f39ca9" opacity="0.55"/>
            <path d="M27 37.5q3 2.8 6 0" fill="none" stroke="#8a5647" stroke-width="1.6" stroke-linecap="round"/>
          </g>
        </g>

        <g class="v4c-bride-group">
          <g class="v4c-head-bride">
            <circle cx="58" cy="32" r="16.5" fill="url(#${uid}-skin)"/>
            <path d="M41 31c0-13 8-19 18-19s17 7 17 19c-4-5-9-7-17-7-7 0-13 2-18 7z" fill="url(#${uid}-hair-b)"/>
            <path d="M48 14q10-5 20 0" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.9"/>
            <g class="v4c-eyes-bride">
              <circle cx="53.5" cy="33" r="1.9" fill="#271c19"/>
              <circle cx="63" cy="33" r="1.9" fill="#271c19"/>
            </g>
            <ellipse cx="50.5" cy="37" rx="3" ry="1.7" fill="#f39ca9" opacity="0.6"/>
            <ellipse cx="66" cy="37" rx="3" ry="1.7" fill="#f39ca9" opacity="0.6"/>
            <path d="M55.5 38.5q3 2.8 5.8 0" fill="none" stroke="#8a5647" stroke-width="1.6" stroke-linecap="round"/>
          </g>
        </g>

        <g class="v4c-heart-beat">
          <path d="M44 13c-2.2-3.3-7-2.2-7 1.7 0 3.7 7 7.3 7 7.3s7-3.6 7-7.3c0-3.9-4.8-5-7-1.7z" fill="url(#${uid}-heart)"/>
        </g>
      </g>
    </svg>`;
  }

  const headTiltGroom = poseKey === 'bow' ? 'rotate(6 43 54)' : 'rotate(-2 43 54)';
  const headTiltBride = poseKey === 'bow' ? 'rotate(-6 85 56)' : 'rotate(2 85 56)';

  return `<svg class="v4-companion-svg" viewBox="0 0 128 124" role="img" aria-label="성우와 소희 3D 캐릭터 가이드">
    ${sharedDefs(uid)}
    <ellipse class="v4c-ground-shadow" cx="64" cy="115" rx="46" ry="7" fill="url(#${uid}-shadow)"/>
    <g class="v4c-couple-bob" data-pose="${poseKey}">
      <!-- Groom (성우) animated group -->
      <g class="v4c-groom-group">
        <path d="M24 108c1-19 9-29 20-29s19 10 20 29z" fill="url(#${uid}-suit)"/>
        <path d="M38 79l6 13 6-13z" fill="#ffffff"/>
        <path d="M42.5 83l1.5 8 1.5-8-1.5-2.5z" fill="#4f7eb8"/>
        <circle cx="51" cy="88" r="2.3" fill="#ffd4dc"/>
        <g transform="${headTiltGroom}">
          <g class="v4c-head-groom">
            <circle cx="43" cy="54" r="20" fill="url(#${uid}-skin)"/>
            <path d="M23 50c1-15 11-23 22-22 11 1 18 9 18 20-4-5-12-8-20-7-9 0-15 3-20 9z" fill="url(#${uid}-hair-g)"/>
            <ellipse cx="32" cy="40" rx="7" ry="2.5" fill="#ffffff" opacity="0.16" transform="rotate(-18 32 40)"/>
            <g class="v4c-eyes-groom">
              <circle class="v4c-eye" cx="37" cy="55" r="2.2" fill="#1e2430"/>
              <circle class="v4c-eye" cx="49" cy="55" r="2.2" fill="#1e2430"/>
              <circle cx="36.3" cy="54.2" r="0.8" fill="#ffffff"/>
              <circle cx="48.3" cy="54.2" r="0.8" fill="#ffffff"/>
            </g>
            <ellipse cx="33" cy="60" rx="3.8" ry="2.1" fill="#f29aa8" opacity="0.55"/>
            <ellipse cx="53" cy="60" rx="3.8" ry="2.1" fill="#f29aa8" opacity="0.55"/>
            <path d="M39.5 61.5q3.5 3.4 7 0" fill="none" stroke="#855244" stroke-width="1.8" stroke-linecap="round"/>
          </g>
        </g>
      </g>

      <!-- Bride (소희) animated group -->
      <g class="v4c-bride-group">
        <path d="M68 56c-5 14-6 31-3 48h39c3-17 1-34-5-48z" fill="#ffffff" opacity="0.68"/>
        <path d="M64 108c2-18 10-28 21-28s19 10 21 28z" fill="url(#${uid}-dress)"/>
        <path d="M77 81q8 5 16 0" fill="none" stroke="#d8e4f3" stroke-width="2" stroke-linecap="round"/>
        <g transform="${headTiltBride}">
          <g class="v4c-head-bride">
            <circle cx="85" cy="56" r="19.5" fill="url(#${uid}-skin)"/>
            <path d="M65.5 54c0-15 9-23 20.5-23s19.5 8 19.5 22c-4-6-11-8-19.5-8-8 0-15 3-20.5 9z" fill="url(#${uid}-hair-b)"/>
            <path d="M73 34q12-6 24 0" fill="none" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/>
            <circle cx="79" cy="32" r="2" fill="#fff7d6"/>
            <circle cx="85" cy="30.5" r="2.3" fill="#ffffff"/>
            <circle cx="91" cy="32" r="2" fill="#fff7d6"/>
            <g class="v4c-eyes-bride">
              <circle class="v4c-eye" cx="79.5" cy="57" r="2.2" fill="#261b18"/>
              <circle class="v4c-eye" cx="91" cy="57" r="2.2" fill="#261b18"/>
              <circle cx="78.8" cy="56.2" r="0.8" fill="#ffffff"/>
              <circle cx="90.3" cy="56.2" r="0.8" fill="#ffffff"/>
            </g>
            <ellipse cx="75.5" cy="62" rx="3.8" ry="2.1" fill="#f29aa8" opacity="0.62"/>
            <ellipse cx="94.5" cy="62" rx="3.8" ry="2.1" fill="#f29aa8" opacity="0.62"/>
            <path d="M81.8 63.2q3.4 3.2 6.8 0" fill="none" stroke="#855244" stroke-width="1.8" stroke-linecap="round"/>
          </g>
        </g>
      </g>

      ${posePropMarkup(poseKey, uid)}
    </g>
  </svg>`;
}
