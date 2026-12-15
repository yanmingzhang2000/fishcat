import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve('qa/visual-refresh/master');
const P = {
  body: '#f5a742',
  bodyLight: '#ffd28a',
  bodyShade: '#e08a2e',
  bodyDeep: '#bf681d',
  pink: '#ff9eb5',
  pinkShade: '#df718f',
  ink: '#2b1c10',
  cream: '#fff8ee',
  creamShade: '#ead6bb',
  paper: '#f4f0e8',
  panel: '#fffaf2',
  muted: '#8c7564',
  edge: '#d9cbbb',
  amber: '#e8a43d',
  amberDark: '#85501a',
  highlight: '#fff3bd',
};

const defs = `
<defs>
  <linearGradient id="paperGrad" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#f8f3ea"/>
    <stop offset="1" stop-color="#eee7db"/>
  </linearGradient>
  <linearGradient id="bodyGrad" x1="0" y1="0" x2="0.82" y2="1">
    <stop offset="0" stop-color="#ffc963"/>
    <stop offset=".42" stop-color="${P.body}"/>
    <stop offset="1" stop-color="#e88b2c"/>
  </linearGradient>
  <radialGradient id="headGrad" cx=".38" cy=".28" r=".8">
    <stop offset="0" stop-color="#ffd27d"/>
    <stop offset=".48" stop-color="${P.body}"/>
    <stop offset="1" stop-color="#e98e2b"/>
  </radialGradient>
  <linearGradient id="creamGrad" x1="0" y1="0" x2="0.15" y2="1">
    <stop offset="0" stop-color="#fffdf8"/>
    <stop offset="1" stop-color="#efdcc4"/>
  </linearGradient>
  <radialGradient id="eyeGrad" cx=".42" cy=".34" r=".76">
    <stop offset="0" stop-color="#ffe083"/>
    <stop offset=".56" stop-color="${P.amber}"/>
    <stop offset="1" stop-color="${P.amberDark}"/>
  </radialGradient>
  <linearGradient id="tailGrad" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#f8a43b"/>
    <stop offset=".6" stop-color="${P.body}"/>
    <stop offset="1" stop-color="#dd8128"/>
  </linearGradient>
  <filter id="softShadow" x="-40%" y="-40%" width="180%" height="180%">
    <feGaussianBlur stdDeviation="18"/>
  </filter>
</defs>`;

function eye(side) {
  const x = side * 79;
  const mirror = side;
  const upper = side < 0
    ? 'M -126 13 C -112 -5 -85 -16 -57 -12 C -45 -10 -37 -4 -34 2'
    : 'M 126 13 C 112 -5 85 -16 57 -12 C 45 -10 37 -4 34 2';
  const lower = side < 0
    ? 'M -34 2 C -52 14 -75 23 -98 24 C -113 24 -123 20 -126 13'
    : 'M 34 2 C 52 14 75 23 98 24 C 113 24 123 20 126 13';
  return `<g id="eye-${side < 0 ? 'left' : 'right'}">
    <path d="${upper} ${lower} Z" fill="url(#eyeGrad)" stroke="${P.ink}" stroke-width="4.3" stroke-linejoin="round"/>
    <ellipse cx="${x}" cy="6" rx="7.3" ry="18" fill="${P.ink}"/>
    <ellipse cx="${x - mirror * 5.5}" cy="0" rx="4.2" ry="6.6" fill="${P.highlight}" opacity=".96"/>
    <path d="${upper}" fill="none" stroke="${P.ink}" stroke-width="6.4" stroke-linecap="round"/>
    <path d="M ${x - 31 * mirror} -24 Q ${x - 2 * mirror} -31 ${x + 32 * mirror} -21" fill="none" stroke="${P.bodyDeep}" stroke-width="3" stroke-linecap="round" opacity=".42"/>
    <path d="M ${x - 35 * mirror} 26 Q ${x} 33 ${x + 36 * mirror} 22" fill="none" stroke="${P.bodyDeep}" stroke-width="2.2" stroke-linecap="round" opacity=".38"/>
  </g>`;
}

function head() {
  return `<g id="master-head">
    <g id="ears">
      <path d="M -176 -71 C -181 -122 -178 -179 -163 -220 C -158 -238 -145 -242 -132 -232 C -110 -216 -88 -195 -62 -171 C -53 -163 -54 -150 -62 -142 C -82 -118 -102 -87 -111 -54 Z" fill="url(#headGrad)" stroke="${P.ink}" stroke-width="6.5" stroke-linejoin="round"/>
      <path d="M 176 -71 C 181 -122 178 -179 163 -220 C 158 -238 145 -242 132 -232 C 110 -216 88 -195 62 -171 C 53 -163 54 -150 62 -142 C 82 -118 102 -87 111 -54 Z" fill="url(#headGrad)" stroke="${P.ink}" stroke-width="6.5" stroke-linejoin="round"/>
      <path d="M -157 -87 C -162 -130 -159 -174 -149 -201 C -146 -211 -138 -212 -131 -206 C -113 -192 -94 -176 -77 -161 C -87 -137 -96 -114 -101 -94 Z" fill="${P.pink}" stroke="${P.pinkShade}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M 157 -87 C 162 -130 159 -174 149 -201 C 146 -211 138 -212 131 -206 C 113 -192 94 -176 77 -161 C 87 -137 96 -114 101 -94 Z" fill="${P.pink}" stroke="${P.pinkShade}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M -150 -174 C -153 -188 -152 -199 -148 -208" fill="none" stroke="#fff5e1" stroke-width="3.6" stroke-linecap="round" opacity=".72"/>
      <path d="M 150 -174 C 153 -188 152 -199 148 -208" fill="none" stroke="#fff5e1" stroke-width="3.6" stroke-linecap="round" opacity=".72"/>
    </g>

    <g id="head-shape">
      <path d="M 0 -119
        C -76 -121 -146 -94 -170 -38
        C -188 2 -189 58 -170 105
        C -150 151 -112 179 -70 192
        C -40 201 40 201 70 192
        C 112 179 150 151 170 105
        C 189 58 188 2 170 -38
        C 146 -94 76 -121 0 -119 Z"
        fill="url(#headGrad)" stroke="${P.ink}" stroke-width="6.5" stroke-linejoin="round"/>
      <path d="M -157 105 C -133 151 -76 180 0 184 C 76 180 133 151 157 105" fill="none" stroke="${P.bodyShade}" stroke-width="9" stroke-linecap="round" opacity=".19"/>
      <path d="M -139 -20 C -131 39 -108 91 -72 125" fill="none" stroke="${P.bodyLight}" stroke-width="12" stroke-linecap="round" opacity=".2"/>
      <path d="M -11 35 C -7 57 -4 75 0 88 C 4 75 7 57 11 35" fill="none" stroke="${P.bodyLight}" stroke-width="12" stroke-linecap="round" opacity=".2"/>
      <path d="M -165 -51 C -151 -48 -143 -43 -136 -37 M -174 -28 C -158 -26 -149 -21 -142 -15 M -174 5 C -159 5 -149 8 -142 12" fill="none" stroke="${P.bodyShade}" stroke-width="7" stroke-linecap="round" opacity=".8"/>
      <path d="M 165 -51 C 151 -48 143 -43 136 -37 M 174 -28 C 158 -26 149 -21 142 -15 M 174 5 C 159 5 149 8 142 12" fill="none" stroke="${P.bodyShade}" stroke-width="7" stroke-linecap="round" opacity=".8"/>
    </g>

    <g id="forehead-markings" fill="none" stroke="${P.bodyShade}" stroke-linecap="round" stroke-linejoin="round">
      <path d="M -48 -102 C -43 -82 -36 -68 -24 -54" stroke-width="7.4" opacity=".82"/>
      <path d="M -16 -111 C -12 -91 -7 -77 0 -64" stroke-width="7.2" opacity=".78"/>
      <path d="M 16 -111 C 12 -91 7 -77 0 -64" stroke-width="7.2" opacity=".78"/>
      <path d="M 48 -102 C 43 -82 36 -68 24 -54" stroke-width="7.4" opacity=".82"/>
      <path d="M -66 -100 C -58 -83 -51 -72 -43 -65" stroke-width="5.5" opacity=".55"/>
      <path d="M 66 -100 C 58 -83 51 -72 43 -65" stroke-width="5.5" opacity=".55"/>
    </g>

    <g id="cheek-tufts">
      <path d="M -169 55 C -184 61 -194 73 -188 87 L -201 94 C -196 104 -185 108 -175 106 L -182 118 C -173 129 -160 131 -151 124" fill="url(#headGrad)" stroke="${P.ink}" stroke-width="4.2" stroke-linejoin="round"/>
      <path d="M 169 55 C 184 61 194 73 188 87 L 201 94 C 196 104 185 108 175 106 L 182 118 C 173 129 160 131 151 124" fill="url(#headGrad)" stroke="${P.ink}" stroke-width="4.2" stroke-linejoin="round"/>
      <path d="M -178 87 C -172 93 -168 97 -163 101" fill="none" stroke="${P.bodyLight}" stroke-width="4" stroke-linecap="round" opacity=".34"/>
      <path d="M 178 87 C 172 93 168 97 163 101" fill="none" stroke="${P.bodyLight}" stroke-width="4" stroke-linecap="round" opacity=".34"/>
    </g>

    <g id="eyes">${eye(-1)}${eye(1)}</g>

    <g id="muzzle">
      <ellipse cx="-25" cy="124" rx="30" ry="24" fill="url(#creamGrad)" stroke="${P.ink}" stroke-width="3.3"/>
      <ellipse cx="25" cy="124" rx="30" ry="24" fill="url(#creamGrad)" stroke="${P.ink}" stroke-width="3.3"/>
      <path d="M -13 87 Q 0 79 13 87 L 8 101 Q 0 109 -8 101 Z" fill="${P.pink}" stroke="${P.ink}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M -4 84 Q 0 81 4 84" fill="none" stroke="#fff7fa" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>
      <path d="M 0 104 L 0 124 M 0 124 C -9 135 -22 138 -32 132 M 0 124 C 9 135 22 138 32 132" fill="none" stroke="${P.ink}" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M -48 116 L -53 119 M -50 127 L -55 129 M 48 116 L 53 119 M 50 127 L 55 129" stroke="${P.creamShade}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M -26 153 Q 0 163 26 153" fill="none" stroke="${P.bodyShade}" stroke-width="2.3" stroke-linecap="round" opacity=".5"/>
    </g>

    <g id="whiskers" fill="none" stroke="${P.ink}" stroke-linecap="round" opacity=".82">
      <path d="M -51 117 C -91 112 -130 110 -171 113" stroke-width="2.4"/>
      <path d="M -52 127 C -94 130 -135 137 -174 147" stroke-width="2.2"/>
      <path d="M -44 138 C -80 148 -112 162 -139 180" stroke-width="2"/>
      <path d="M 51 117 C 91 112 130 110 171 113" stroke-width="2.4"/>
      <path d="M 52 127 C 94 130 135 137 174 147" stroke-width="2.2"/>
      <path d="M 44 138 C 80 148 112 162 139 180" stroke-width="2"/>
    </g>

    <path d="M -25 169 Q 0 180 25 169" fill="none" stroke="${P.ink}" stroke-width="2.8" stroke-linecap="round" opacity=".62"/>
    <path d="M -105 153 Q 0 194 105 153" fill="none" stroke="${P.bodyLight}" stroke-width="8" stroke-linecap="round" opacity=".17"/>
  </g>`;
}

function catCore() {
  return `<g id="master-cat">
    <g id="tail">
      <path d="M 681 791 C 785 813 861 867 875 930 C 891 1004 826 1051 752 1046 C 697 1043 658 1009 655 972 C 652 940 675 917 703 911 C 681 903 668 889 671 867 C 675 839 702 825 731 832"
        fill="none" stroke="${P.ink}" stroke-width="62" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M 681 791 C 785 813 861 867 875 930 C 891 1004 826 1051 752 1046 C 697 1043 658 1009 655 972 C 652 940 675 917 703 911 C 681 903 668 889 671 867 C 675 839 702 825 731 832"
        fill="none" stroke="url(#tailGrad)" stroke-width="50" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M 716 806 C 792 830 841 877 847 930" fill="none" stroke="${P.bodyLight}" stroke-width="8" stroke-linecap="round" opacity=".38"/>
      <g fill="none" stroke="${P.bodyShade}" stroke-width="9.5" stroke-linecap="round" opacity=".9">
        <path d="M 808 890 L 844 878"/>
        <path d="M 847 938 L 882 936"/>
        <path d="M 828 992 L 851 1018"/>
        <path d="M 758 1032 L 757 1058"/>
        <path d="M 681 940 L 668 956"/>
      </g>
      <path d="M 691 895 C 680 905 677 918 682 930" fill="none" stroke="${P.bodyLight}" stroke-width="5" stroke-linecap="round" opacity=".32"/>
    </g>

    <g id="hind-haunches">
      <path d="M 435 720 C 366 736 338 817 360 891 C 378 948 432 974 486 946 C 505 936 518 918 522 895 L 523 775 Z" fill="url(#bodyGrad)" stroke="${P.ink}" stroke-width="5.8" stroke-linejoin="round"/>
      <path d="M 665 720 C 734 736 762 817 740 891 C 722 948 668 974 614 946 C 595 936 582 918 578 895 L 577 775 Z" fill="url(#bodyGrad)" stroke="${P.ink}" stroke-width="5.8" stroke-linejoin="round"/>
      <path d="M 374 805 C 363 844 369 890 391 923" fill="none" stroke="${P.bodyShade}" stroke-width="14" stroke-linecap="round" opacity=".43"/>
      <path d="M 726 805 C 737 844 731 890 709 923" fill="none" stroke="${P.bodyShade}" stroke-width="14" stroke-linecap="round" opacity=".43"/>
      <path d="M 397 902 C 418 927 445 939 471 936" fill="none" stroke="${P.bodyLight}" stroke-width="7" stroke-linecap="round" opacity=".2"/>
      <path d="M 703 902 C 682 927 655 939 629 936" fill="none" stroke="${P.bodyLight}" stroke-width="7" stroke-linecap="round" opacity=".2"/>
    </g>

    <g id="body">
      <path d="M 550 526 C 471 533 420 590 398 696 C 372 822 393 914 474 950 C 514 968 586 968 626 950 C 707 914 728 822 702 696 C 680 590 629 533 550 526 Z" fill="url(#bodyGrad)" stroke="${P.ink}" stroke-width="6.5" stroke-linejoin="round"/>
      <path d="M 464 574 C 420 628 400 725 403 827" fill="none" stroke="${P.bodyLight}" stroke-width="18" stroke-linecap="round" opacity=".17"/>
      <path d="M 654 585 C 694 650 708 772 695 873" fill="none" stroke="${P.bodyShade}" stroke-width="17" stroke-linecap="round" opacity=".17"/>
      <path d="M 431 650 C 456 658 474 672 484 691 M 417 701 C 443 705 462 716 475 734 M 410 807 C 437 797 461 798 482 809"
        fill="none" stroke="${P.bodyShade}" stroke-width="10" stroke-linecap="round" opacity=".82"/>
      <path d="M 669 650 C 644 658 626 672 616 691 M 683 701 C 657 705 638 716 625 734 M 690 807 C 663 797 639 798 618 809"
        fill="none" stroke="${P.bodyShade}" stroke-width="10" stroke-linecap="round" opacity=".82"/>
      <path d="M 550 566 C 517 581 493 625 485 693 L 479 838 C 505 861 526 869 550 871 C 574 869 595 861 621 838 L 615 693 C 607 625 583 581 550 566 Z"
        fill="url(#creamGrad)" stroke="${P.bodyShade}" stroke-width="2.6" stroke-linejoin="round" opacity=".96"/>
      <path d="M 550 585 C 529 606 517 644 514 687 L 510 808" fill="none" stroke="#fffdf8" stroke-width="8" stroke-linecap="round" opacity=".48"/>
      <path d="M 528 832 C 538 839 546 842 550 842 C 554 842 562 839 572 832" fill="none" stroke="${P.creamShade}" stroke-width="2.5" stroke-linecap="round" opacity=".5"/>
    </g>

    <g id="neck-ruff">
      <path d="M 478 604 C 496 622 513 638 529 651 L 541 634 L 550 657 L 561 634 L 574 651 C 590 638 606 622 622 604 C 597 618 574 624 550 622 C 526 624 503 618 478 604 Z"
        fill="${P.cream}" stroke="${P.ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M 500 617 C 519 628 534 636 550 638 C 566 636 581 628 600 617" fill="none" stroke="${P.creamShade}" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>
    </g>

    <g id="front-legs">
      <path d="M 478 649 C 450 674 436 731 433 793 C 431 842 438 885 451 912 C 455 922 466 928 480 927 L 511 923 C 521 920 526 910 525 897 L 520 691 C 511 666 498 653 478 649 Z" fill="url(#bodyGrad)" stroke="${P.ink}" stroke-width="5.7" stroke-linejoin="round"/>
      <path d="M 622 649 C 650 674 664 731 667 793 C 669 842 662 885 649 912 C 645 922 634 928 620 927 L 589 923 C 579 920 574 910 575 897 L 580 691 C 589 666 602 653 622 649 Z" fill="url(#bodyGrad)" stroke="${P.ink}" stroke-width="5.7" stroke-linejoin="round"/>
      <path d="M 458 705 C 448 752 447 810 454 863" fill="none" stroke="${P.bodyLight}" stroke-width="9" stroke-linecap="round" opacity=".23"/>
      <path d="M 642 705 C 652 752 653 810 646 863" fill="none" stroke="${P.bodyLight}" stroke-width="9" stroke-linecap="round" opacity=".23"/>
      <path d="M 447 732 C 439 766 438 809 443 846 M 653 732 C 661 766 662 809 657 846" fill="none" stroke="${P.bodyShade}" stroke-width="4" stroke-linecap="round" opacity=".48"/>
      <g id="paws">
        <ellipse cx="478" cy="925" rx="46" ry="27" fill="url(#creamGrad)" stroke="${P.ink}" stroke-width="4.5"/>
        <ellipse cx="622" cy="925" rx="46" ry="27" fill="url(#creamGrad)" stroke="${P.ink}" stroke-width="4.5"/>
        <path d="M 459 916 C 461 928 461 936 460 943 M 478 913 C 478 927 478 937 478 946 M 497 916 C 495 928 495 936 496 943" fill="none" stroke="${P.creamShade}" stroke-width="2.3" stroke-linecap="round"/>
        <path d="M 603 916 C 605 928 605 936 604 943 M 622 913 C 622 927 622 937 622 946 M 641 916 C 639 928 639 936 640 943" fill="none" stroke="${P.creamShade}" stroke-width="2.3" stroke-linecap="round"/>
      </g>
    </g>

    <g id="head" transform="translate(550 430)">
      ${head()}
    </g>
  </g>`;
}

function card(x, y, w, h, title, body) {
  return `<g transform="translate(${x} ${y})">
    <rect width="${w}" height="${h}" rx="24" fill="${P.panel}" stroke="${P.edge}" stroke-width="2"/>
    <text x="24" y="34" font-family="Microsoft YaHei, Arial" font-size="15" font-weight="800" fill="${P.muted}" letter-spacing="1">${title}</text>
    ${body}
  </g>`;
}

const cat = catCore();
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200" viewBox="0 0 1600 1200">
  ${defs}
  <rect width="1600" height="1200" fill="url(#paperGrad)"/>
  <text x="56" y="54" font-family="Microsoft YaHei, Arial" font-size="28" font-weight="900" fill="${P.ink}">FishCat Master 01 · A 温和圆脸 · 正坐</text>
  <text x="56" y="80" font-family="Microsoft YaHei, Arial" font-size="14" fill="${P.muted}">2D 卡通写实 · 70% 成年猫真实结构 + 30% 卡通表情 · AI 精修前角色规格稿</text>
  <g transform="translate(1512 52)">
    <circle r="26" fill="${P.body}" stroke="${P.ink}" stroke-width="4"/>
    <text x="0" y="9" text-anchor="middle" font-family="Arial" font-size="26" font-weight="900" fill="${P.ink}">A</text>
  </g>

  <rect x="56" y="108" width="1048" height="1030" rx="30" fill="#fffaf2" stroke="${P.edge}" stroke-width="2"/>
  <text x="84" y="143" font-family="Microsoft YaHei, Arial" font-size="14" font-weight="700" fill="${P.muted}">01 / HERO POSE · 正面正坐 · 默认待机</text>
  <ellipse cx="550" cy="1012" rx="305" ry="28" fill="${P.ink}" opacity=".12" filter="url(#softShadow)"/>
  ${cat}
  <g transform="translate(84 1070)" font-family="Microsoft YaHei, Arial">
    <circle cx="9" cy="9" r="8" fill="${P.body}"/>
    <text x="26" y="14" font-size="13" fill="${P.muted}">主轮廓：柔和矢量</text>
    <circle cx="178" cy="9" r="8" fill="${P.bodyShade}"/>
    <text x="195" y="14" font-size="13" fill="${P.muted}">单层柔和明暗</text>
    <circle cx="356" cy="9" r="8" fill="${P.creamShade}"/>
    <text x="373" y="14" font-size="13" fill="${P.muted}">少量毛边，不做毛丝</text>
  </g>

  ${card(1132, 108, 412, 282, 'IDENTITY LOCK / 正脸锁形', `
    <g transform="translate(206 150) scale(.39)">${head()}</g>
    <text x="24" y="252" font-family="Microsoft YaHei, Arial" font-size="12" fill="${P.muted}">脸型、眼睛、鼻子和耳位在所有姿态中保持一致。</text>
  `)}

  ${card(1132, 416, 412, 362, 'FIVE ANCHORS / 第一识别锚点', `
    <g font-family="Microsoft YaHei, Arial" fill="${P.ink}">
      <g transform="translate(24 66)">
        <circle cx="14" cy="12" r="14" fill="${P.bodyLight}"/><text x="14" y="17" text-anchor="middle" font-size="12" font-weight="900">1</text>
        <text x="40" y="10" font-size="16" font-weight="800">三角立耳</text>
        <text x="40" y="31" font-size="12" fill="${P.muted}">耳根宽、耳尖略圆，绝不垂耳</text>
      </g>
      <g transform="translate(24 126)">
        <circle cx="14" cy="12" r="14" fill="${P.bodyLight}"/><text x="14" y="17" text-anchor="middle" font-size="12" font-weight="900">2</text>
        <text x="40" y="10" font-size="16" font-weight="800">成年圆脸</text>
        <text x="40" y="31" font-size="12" fill="${P.muted}">脸颊宽，但保留下颌和脖子</text>
      </g>
      <g transform="translate(24 186)">
        <circle cx="14" cy="12" r="14" fill="${P.bodyLight}"/><text x="14" y="17" text-anchor="middle" font-size="12" font-weight="900">3</text>
        <text x="40" y="10" font-size="16" font-weight="800">短平口鼻</text>
        <text x="40" y="31" font-size="12" fill="${P.muted}">小粉鼻 + 明显胡须垫，禁止狗嘴</text>
      </g>
      <g transform="translate(24 246)">
        <circle cx="14" cy="12" r="14" fill="${P.bodyLight}"/><text x="14" y="17" text-anchor="middle" font-size="12" font-weight="900">4</text>
        <text x="40" y="10" font-size="16" font-weight="800">杏仁眼</text>
        <text x="40" y="31" font-size="12" fill="${P.muted}">竖直瞳孔，不画成圆眼幼态猫</text>
      </g>
      <g transform="translate(24 306)">
        <circle cx="14" cy="12" r="14" fill="${P.bodyLight}"/><text x="14" y="17" text-anchor="middle" font-size="12" font-weight="900">5</text>
        <text x="40" y="10" font-size="16" font-weight="800">长尾巴</text>
        <text x="40" y="31" font-size="12" fill="${P.muted}">完整可见，默认绕向身体一侧</text>
      </g>
    </g>
  `)}

  ${card(1132, 806, 412, 332, 'SCALE &amp; LAYER / 缩小与拆层', `
    <g font-family="Microsoft YaHei, Arial">
      <g transform="translate(28 56)">
        <rect width="100" height="112" rx="14" fill="#f8f1e6" stroke="${P.edge}"/>
        <g transform="translate(50 88) scale(.064) translate(-550 -600)">${cat}</g>
        <text x="50" y="105" text-anchor="middle" font-size="11" fill="${P.muted}">64px</text>
      </g>
      <g transform="translate(145 50)">
        <rect width="100" height="118" rx="14" fill="#f8f1e6" stroke="${P.edge}"/>
        <g transform="translate(50 92) scale(.096) translate(-550 -600)">${cat}</g>
        <text x="50" y="110" text-anchor="middle" font-size="11" fill="${P.muted}">96px</text>
      </g>
      <g transform="translate(262 44)">
        <rect width="108" height="124" rx="14" fill="#f8f1e6" stroke="${P.edge}"/>
        <g transform="translate(54 98) scale(.128) translate(-550 -600)">${cat}</g>
        <text x="54" y="116" text-anchor="middle" font-size="11" fill="${P.muted}">128px</text>
      </g>
      <text x="28" y="194" font-size="13" font-weight="800" fill="${P.ink}">建议拆层</text>
      <text x="28" y="218" font-size="12" fill="${P.muted}">头部 · 耳朵 · 眼睛 · 身体 · 前腿 · 尾巴 · 阴影</text>
      <g transform="translate(28 244)">
        <rect width="24" height="24" rx="5" fill="${P.body}"/>
        <rect x="34" width="24" height="24" rx="5" fill="${P.bodyShade}"/>
        <rect x="68" width="24" height="24" rx="5" fill="${P.bodyLight}"/>
        <rect x="102" width="24" height="24" rx="5" fill="${P.pink}"/>
        <rect x="136" width="24" height="24" rx="5" fill="${P.ink}"/>
        <rect x="170" width="24" height="24" rx="5" fill="${P.cream}" stroke="${P.edge}"/>
        <text x="208" y="17" font-size="11" fill="${P.muted}">PALETTE</text>
      </g>
    </g>
  `)}

  <text x="56" y="1172" font-family="Microsoft YaHei, Arial" font-size="12" fill="${P.muted}">母版 v0.2 · 用于锁定角色比例、脸型与拆层；最终 AI 精修必须保持本图五个锚点和色板不变。</text>
</svg>`;

const catAsset = `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="900" viewBox="260 130 720 930">
  ${defs}
  ${cat}
</svg>`;

fs.writeFileSync(path.join(outDir, 'master-01-sit-sheet.svg'), sheet, 'utf8');
fs.writeFileSync(path.join(outDir, 'master-01-sit-sheet.html'), `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:1600px;height:1200px;overflow:hidden;background:#f4f0e8}svg{display:block}</style></head><body>${sheet}</body></html>`, 'utf8');
fs.writeFileSync(path.join(outDir, 'master-01-sit-cat.svg'), catAsset, 'utf8');
fs.writeFileSync(path.join(outDir, 'master-01-sit-cat.html'), `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:700px;height:900px;overflow:hidden;background:transparent}svg{display:block}</style></head><body>${catAsset}</body></html>`, 'utf8');
console.log('generated master SVG/HTML');
