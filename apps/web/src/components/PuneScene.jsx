import React from "react";

function Tower({ x, y, width, color }) {
  const floors = Math.floor((415 - y) / 15);
  return (
    <g className="tower" transform={`translate(${x} ${y})`}>
      <path fill={color} d={`M0 0h${width}v${435 - y}H0z`} />
      <rect x="6" y="-8" width={width * 0.6} height="8" fill={color} />
      <rect width={width * 0.25} height={435 - y} x={width * 0.75} fill="#407bb3" opacity=".22" />
      {Array.from({ length: floors }, (_, i) => (
        <path
          key={i}
          d={`M5 ${i * 15 + 9}h${width - 10}`}
          className="office-windows"
          stroke="#f1fbff"
          strokeWidth="7"
          opacity=".73"
          strokeDasharray="6 4"
        />
      ))}
    </g>
  );
}

function Tree({ x, y, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path
        fill="#14766a"
        d="M0 -31C-64 -20 -65 -79 -33 -89C-43 -151 34 -153 34 -101C77 -79 52 -25 0 -31"
      />
      <path
        fill="#3caf81"
        d="M-41 -42Q-78 -68 -33 -89C-44 -148 30 -155 34 -101Q8 -103 8 -72Q-30 -76 -41 -42"
      />
      <path d="M-4 0L0 -112 4 0" fill="#194d50" />
      <path d="M0 -36l-24 -31m24 14 23 -30" stroke="#194d50" fill="none" strokeWidth="3" />
    </g>
  );
}

function Bastion({ x }) {
  return (
    <g transform={`translate(${x} 316)`}>
      <path d="M-44 105L-36 0H36L44 105Z" fill="url(#stone)" />
      <path d="M6 0H36L44 105H5Z" fill="#914939" opacity=".35" />
      <path d="M-39 0H39M-40 8H40M-43 91H43" stroke="#833e30" strokeWidth="5" />
      {[-32, -16, 0, 16, 32].map((n) => (
        <g key={n}>
          <path d={`M${n - 7} 0v-11q7 -15 14 0V0`} fill="#d88354" />
          <path d={`M${n} -9v5m0 25v11`} stroke="#693739" strokeWidth="3" />
        </g>
      ))}
    </g>
  );
}

function Gate() {
  return (
    <g>
      <path fill="url(#stone)" d="M140 331H741V421H140Z" />
      <path stroke="#ae5940" strokeWidth="13" strokeDasharray="13 3" d="M140 326H741" />
      <path stroke="#783934" strokeWidth="4" d="M143 335H739M142 402H743" />
      <path fill="#8a4834" d="M334 271H548V421H334Z" />
      <path fill="#ffe0a4" d="M349 261H533V330H349Z" />
      <path d="M340 270L376 242H506L542 270Z" fill="#934231" />
      <path stroke="#572e32" strokeWidth="6" d="M335 271H547M343 322H539" />
      <path fill="#ffdfa8" d="M392 213H490V255H392Z" />
      <path fill="#ad5031" d="M374 216Q397 209 402 194H480Q486 208 508 216Z" />
      <path d="M375 216H507M391 249H492" stroke="#5f3032" strokeWidth="5" />
      <path d="M441 194V125" stroke="#764433" strokeWidth="3" />
      <path d="M443 127Q472 116 503 130L477 138 503 155Q473 142 443 156Z" fill="#ff7427" />
      {[0, 1].map((row) =>
        Array.from({ length: row ? 9 : 4 }, (_, i) => (
          <g key={i} transform={`translate(${row ? 354 + i * 20 : 400 + i * 22} ${row ? 280 : 223})`}>
            <path className="fort-window" fill="#563138" d="M0 0H15V26H0Z" />
            <path d="M-2 0Q7 17 17 0M7 0V29" fill="none" stroke="#bd6c44" strokeWidth="3" />
          </g>
        )),
      )}
      <rect x="351" y="310" width="180" height="9" fill="#9e5035" />
      <path d="M350 315H532" stroke="#fbb475" strokeWidth="5" strokeDasharray="3 5" />
      <rect x="355" y="327" width="172" height="94" fill="url(#stone)" />
      <path
        d="M394 421V382Q395 352 441 337Q487 352 488 382V421"
        fill="#3a2632"
        stroke="#f3ad72"
        strokeWidth="8"
      />
      <path d="M406 421V386Q406 363 441 349Q476 363 476 386V421" fill="#603436" />
      <path d="M441 352V421M410 381H471M407 399H475" stroke="#382636" strokeWidth="4" />
      <path d="M410 388H475M410 407H475" stroke="#ffb86e" strokeDasharray="2 8" strokeWidth="3" />
      <Bastion x={305} />
      <Bastion x={577} />
    </g>
  );
}

function Rickshaw() {
  return (
    <g transform="translate(560 426)">
      <ellipse fill="#364c70" opacity=".35" cx="54" cy="62" rx="78" ry="6" />
      <path fill="#19344f" d="M0 49V5Q0 -8 13 -8H76Q89 -8 96 5L111 29Q120 31 120 53H0Z" />
      <path d="M1 4Q1 -8 15 -8H75Q92 -8 95 4Z" fill="#ffb608" />
      <path fill="#a0d5e9" d="M9 10H35V29H9ZM43 10H66V43H43ZM77 10H91L102 29H77Z" />
      <path d="M0 34H36V46H0ZM74 32H114L121 45H74Z" fill="#ffb608" />
      <path d="M56 43V18Q68 15 66 33L78 36V44Z" fill="#17435b" />
      <circle cx="62" cy="16" r="6" fill="#843e29" />
      {[21, 100].map((x) => (
        <g key={x}>
          <circle fill="#17263c" cx={x} cy="52" r="13" />
          <circle cx={x} cy="52" r="6" fill="#9db3c8" />
        </g>
      ))}
      <path className="night-only" d="M116 35L227 18V53L116 40Z" fill="url(#headlight)" />
      <path d="M113 37H120" stroke="white" strokeWidth="5" />
    </g>
  );
}

export default function PuneScene() {
  return (
    <svg viewBox="0 0 800 530" className="pune-scene" aria-hidden="true">
      <defs>
        <linearGradient id="headlight">
          <stop stopColor="#fff1a6" stopOpacity=".9"/>
          <stop offset="1" stopColor="#ffe6b0" stopOpacity="0"/>
        </linearGradient>
        <radialGradient id="moonlight">
          <stop stopColor="#fff2c4" stopOpacity=".45"/>
          <stop offset="1" stopColor="#f9d7ff" stopOpacity="0"/>
        </radialGradient>
        <pattern id="stone" width="26" height="16" patternUnits="userSpaceOnUse">
          <rect width="26" height="16" fill="#da885f" />
          <path d="M0 0H26M0 8H26M2 0V8M15 8V16" stroke="#b76348" strokeWidth="1.3" />
          <rect x="3" y="1" width="22" height="2" fill="#eda77a" />
        </pattern>
      </defs>
      <circle className="day-only" cx="541" cy="184" r="102" fill="#ffd67a" />
      <g className="night-only">
        <circle cx="536" cy="136" r="166" fill="url(#moonlight)" />
        <circle className="moon" cx="536" cy="136" r="62" fill="#fff1cd"/>
        <g fill="#f4dca7" opacity=".55">
          <circle cx="509" cy="111" r="11"/><circle cx="533" cy="98" r="5"/>
          <circle cx="565" cy="166" r="8"/>
        </g>
        {Array.from({ length: 68 }, (_, i) => {
          const x = 45 + ((i * 151) % 741);
          const y = 14 + ((i * i * 19 + 43 * i) % 215);
          if (Math.hypot(x - 536, y - 136) < 70) return null;
          return <circle key={i} className="star" cx={x} cy={y} r={0.8 + (i % 4) * 0.47}
            fill={i % 3 === 0 ? "#ffdfac" : "#e6eaff"} opacity={0.5 + (i % 5) / 10}/>;
        })}
        <path fill="#ffe3af" d="M351 69l2 8 7 2-7 2-2 8-2-8-7-2 7-2zm310-28 2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>
      </g>
      <g className="clouds" fill="white">
        <path d="M110 179q4 -18 29 -17a37 37 0 0 1 72 -1q32 -8 41 18Z" />
        <path d="M553 128q3 -17 32 -21a40 40 0 0 1 76 -3q30 -9 42 24Z" />
        <path d="M288 98q6 -13 24 -13a22 22 0 0 1 42 0q14 0 25 13Z" />
      </g>
      <g className="day-only" fill="none" stroke="#4582ad" strokeWidth="3" strokeLinecap="round">
        <path d="M245 138q9 -1 15 8q1 -10 12 -13M287 122q6 -1 11 6q2 -7 10 -10M538 64q9 -1 15 8q1 -10 12 -13" />
      </g>
      <path d="M0 374L176 240 238 270 358 192 490 288 703 165 800 212V425H0Z" fill="#b8dcec" />
      <path d="M0 391L166 295 261 324 420 248 567 312 735 233 800 264V441H0Z" fill="#86c6cb" />
      {[
        [68, 323, 48],
        [133, 252, 55],
        [182, 295, 37],
        [214, 212, 49],
        [271, 284, 56],
        [558, 256, 57],
        [624, 203, 43],
        [676, 280, 59],
        [730, 174, 60],
        [786, 230, 55],
      ].map(([x, y, w], i) => (
        <Tower key={x} x={x} y={y} width={w} color={i % 2 ? "#95bfdc" : "#6c9ec5"} />
      ))}
      <path d="M0 412Q75 347 170 358T400 349T800 324V452H0Z" fill="#49a786" />
      <Gate />
      <Tree x={678} y={425} s={1.26} />
      <Tree x={770} y={426} s={1.7} />
      <Tree x={203} y={422} s={1.1} />
      <Tree x={105} y={429} s={0.72} />
      <path d="M0 433Q162 379 365 421L800 415V475H0Z" fill="#78bf77" />
      <path d="M0 465Q192 395 404 426L800 420V532H0Z" fill="#577295" />
      <path d="M0 466Q192 395 404 426L800 420" stroke="#ffe8bf" strokeWidth="10" fill="none" />
      <path
        d="M30 508Q210 435 405 461L800 455"
        stroke="#fff9de"
        strokeWidth="5"
        strokeDasharray="42 27"
        fill="none"
      />
      <g className="rickshaw"><Rickshaw /></g>
      <path d="M0 500L800 504V530H0Z" fill="#aabed2" />
      <path d="M0 500L800 504" stroke="#fdf6e5" strokeWidth="7" />
      <path
        d="M0 531V457Q54 430 80 478Q98 435 148 475Q182 442 225 487Q283 449 305 514Q364 472 413 530Z"
        fill="#288c76"
      />
      <path
        d="M0 530V486Q52 464 100 515Q146 471 199 513Q270 472 293 530ZM643 530Q645 480 714 487Q721 436 801 458V530Z"
        fill="#146568"
      />
      <path d="M733 530q-18 -33 13 -72q13 35 1 56q17 -49 53 -46v62" fill="#46ad75" />
    </svg>
  );
}
