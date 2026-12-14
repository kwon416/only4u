import styles from "./winter.module.css";

/**
 * 밤하늘 바탕과 별. 부모(position: relative, isolation: isolate) 전체를 뒤에서 채운다. 장식이므로 숨긴다.
 */
export function WinterSky() {
  return (
    <div className={styles.sky} aria-hidden="true">
      <svg className={styles.stars} viewBox="0 0 400 160" preserveAspectRatio="xMidYMin slice" focusable="false">
        {[[24, 22], [70, 48], [118, 14], [160, 60], [214, 30], [262, 52], [308, 18], [352, 44], [384, 70], [40, 86], [190, 96], [334, 92]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 1.4 : 0.9} className={i % 4 === 0 ? styles.twinkle : undefined} style={{ animationDelay: `${i * 0.7}s` }} />
        ))}
      </svg>
    </div>
  );
}

/**
 * 직접 그린 눈 덮인 겨울 마을(먼 산, 숲, 집, 눈밭, 앞쪽 나무). 글과 겹치지 않도록 흐름 안에 놓고,
 * 아래에 같은 눈 색 영역(버튼 자리)을 이어 붙인다. 색은 tokens.css 변수를 CSS에서 칠한다.
 */
export function WinterLand({ className }: { className?: string }) {
  return (
    <div className={className ? `${styles.land} ${className}` : styles.land} aria-hidden="true">
      {/* 가운데 0~400이 휴대폰에서 보이는 장면이고, 양옆은 넓은 화면을 위한 연장이다 */}
      {/* 넓은 화면(PC)에서도 위가 잘리지 않게 같은 장면을 좌우로 한 번씩 더 이어 붙인다.
          화면 높이에 맞춰 그리고 양옆만 잘라 내므로 휴대폰에서 보이는 모습은 그대로다. */}
      <svg viewBox="-1600 0 3600 240" preserveAspectRatio="xMidYMax slice" focusable="false">
        {[-1200, 0, 1200].map((dx) => (
          <g key={dx} transform={dx ? `translate(${dx} 0)` : undefined}>
            {/* 먼 산과 눈 덮인 봉우리 */}
            <path className={styles.mountain} d="M-400 150 L-344 112 L-300 134 L-236 90 L-182 128 L-128 104 L-70 136 L-30 118 L0 150 L48 104 L82 128 L130 82 L176 126 L214 96 L262 132 L304 90 L350 124 L400 98 L452 130 L512 88 L566 124 L626 102 L684 134 L742 96 L800 128 L800 190 L-400 190 Z" />
            <path className={styles.peak} d="M130 82 L117 95 L126 93 L131 99 L138 92 L143 95 Z M304 90 L292 102 L300 100 L306 106 L312 99 L317 102 Z M48 104 L39 113 L46 112 L50 116 L55 111 Z M-236 90 L-248 102 L-240 100 L-234 106 L-228 99 L-223 102 Z M512 88 L500 100 L508 98 L514 104 L520 97 L525 100 Z" />
            {/* 숲 */}
            <g className={styles.forest}>
              {[-380, -352, -330, -262, -240, -150, -128, -60, -36, 8, 30, 54, 92, 150, 172, 196, 330, 352, 378, 396, 440, 470, 600, 622, 700, 724, 760].map((x, i) => (
                <path key={x} d={`M${x} ${148 - (i % 3) * 8} l${9 + (i % 2) * 3} ${30 + (i % 3) * 8} h-${18 + (i % 2) * 6} Z`} />
              ))}
            </g>
            {/* 집 두 채, 불 켜진 창 */}
            <g className={styles.house}>
              <path d="M228 154 h46 v28 h-46 Z" />
              <path d="M312 160 h34 v22 h-34 Z" />
              <path d="M-196 158 h40 v26 h-40 Z" />
              <path d="M520 160 h38 v24 h-38 Z" />
            </g>
            <path className={styles.roof} d="M222 156 L251 132 L280 156 Z M307 162 L329 144 L351 162 Z M-202 160 L-176 138 L-150 160 Z M514 162 L539 141 L564 162 Z" />
            <g className={styles.window}>
              <rect x="236" y="162" width="8" height="8" rx="1" />
              <rect x="258" y="162" width="8" height="8" rx="1" className={styles.twinkle} />
              <rect x="324" y="167" width="7" height="7" rx="1" />
              <rect x="-186" y="166" width="8" height="8" rx="1" className={styles.twinkle} />
              <rect x="534" y="167" width="8" height="8" rx="1" />
            </g>
            {/* 눈밭 */}
            <path className={styles.snowBack} d="M-400 184 C-320 174 -240 190 -160 182 S-60 176 0 186 C60 176 120 190 190 182 S320 172 400 184 C470 192 540 176 620 184 S740 190 800 180 L800 240 L-400 240 Z" />
            <path className={styles.snowFront} d="M-400 200 C-340 192 -280 212 -210 204 C-140 196 -60 212 0 206 C40 196 96 214 150 204 C210 192 250 214 300 202 C340 194 372 200 400 196 C460 190 520 212 590 204 C660 196 730 210 800 200 L800 240 L-400 240 Z" />
            {/* 오너먼트 */}
            <circle className={styles.ornamentRed} cx="292" cy="194" r="9" />
            <path className={styles.ornamentCap} d="M289 184 h6 v3 h-6 Z" />
            <circle className={styles.ornamentGreen} cx="118" cy="199" r="5.5" />
            <circle className={styles.ornamentRed} cx="-110" cy="200" r="6" />
            <circle className={styles.ornamentGreen} cx="660" cy="198" r="7" />
            {/* 앞쪽 눈 덮인 나무(휴대폰에서도 보이도록 가운데 쪽으로 옮김) */}
            <g transform="translate(28 0)">
              <g className={styles.pine}>
                <path d="M34 92 L66 150 H2 Z" />
                <path d="M34 120 L74 192 H-6 Z" />
                <path d="M34 152 L82 236 H-14 Z" />
              </g>
              <g className={styles.pineSnow}>
                <path d="M34 92 L44 110 C38 107 32 112 25 108 Z" />
                <path d="M14 140 C24 134 36 142 46 136 C54 140 60 138 64 142 L60 146 H8 Z" />
                <path d="M6 182 C18 176 30 186 42 178 C54 184 64 178 72 184 L70 188 H2 Z" />
              </g>
            </g>
            <g className={styles.pine}>
              <path d="M-300 120 L-272 172 H-328 Z" />
              <path d="M-300 146 L-264 210 H-336 Z" />
              <path d="M720 110 L750 166 H690 Z" />
              <path d="M720 138 L758 206 H682 Z" />
              <path d="M384 138 L400 170 H368 Z" />
              <path d="M384 156 L404 194 H364 Z" />
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
