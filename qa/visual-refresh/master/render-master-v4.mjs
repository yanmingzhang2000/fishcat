import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve('qa/visual-refresh/master');
const C = {
  ink: '#3b2618',
  inkSoft: '#6e4b32',
  orange: '#f6a43c',
  orangeLight: '#ffd27a',
  orangePale: '#ffe4a9',
  orangeShade: '#dc8328',
  orangeDeep: '#b9621c',
  cream: '#fff8e9',
  creamShade: '#e7cdb0',
  pink: '#f58d9f',
  pinkDeep: '#c9657b',
  amber: '#e7a12d',
  amberDeep: '#825019',
  paper: '#f2eee7',
  panel: '#fffaf1',
  edge: '#d8cab8',
  muted: '#806c5c',
};

const defs = `
<defs>
  <linearGradient id="headFill" x1="0" y1="0" x2=".78" y2="1">
    <stop offset="0" stop-color="#ffd275"/>
    <stop offset=".45" stop-color="${C.orange}"/>
    <stop offset="1" stop-color="#eb9130"/>
  </linearGradient>
  <linearGradient id="bodyFill" x1=".1" y1="0" x2=".9" y2="1">
    <stop offset="0" stop-color="#ffc35d"/>
    <stop offset=".5" stop-color="${C.orange}"/>
    <stop offset="1" stop-color="#e2862b"/>
  </linearGradient>
  <linearGradient id="legFill" x1="0" y1="0" x2="1" y2=".9">
    <stop offset="0" stop-color="#ffd071"/>
    <stop offset=".58" stop-color="#f5a03a"/>
    <stop offset="1" stop-color="#d97d24"/>
  </linearGradient>
  <linearGradient id="creamFill" x1=".15" y1="0" x2=".9" y2="1">
    <stop offset="0" stop-color="#fffdf6"/>
    <stop offset=".58" stop-color="${C.cream}"/>
    <stop offset="1" stop-color="#ead0b3"/>
  </linearGradient>
  <linearGradient id="earFill" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffd47f"/>
    <stop offset="1" stop-color="#e88d2e"/>
  </linearGradient>
  <linearGradient id="irisFill" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffd966"/>
    <stop offset=".5" stop-color="#db921f"/>
    <stop offset="1" stop-color="#8e5717"/>
  </linearGradient>
  <linearGradient id="tailFill" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffbd53"/>
    <stop offset=".6" stop-color="#ef9630"/>
    <stop offset="1" stop-color="#ce721f"/>
  </linearGradient>
  <radialGradient id="cheekLight" cx=".35" cy=".28" r=".8">
    <stop offset="0" stop-color="#ffdf98" stop-opacity=".7"/>
    <stop offset=".65" stop-color="#ffc665" stop-opacity=".15"/>
    <stop offset="1" stop-color="#ffc665" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="paperFill" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#f8f4ed"/>
    <stop offset="1" stop-color="#ece4d8"/>
  </linearGradient>
  <filter id="softShadow" x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur stdDeviation="20"/>
  </filter>
  <filter id="bodyBlur" x="-40%" y="-40%" width="180%" height="180%">
    <feGaussianBlur stdDeviation="10"/>
  </filter>
</defs>`;

function eye(side) {
  const left = side < 0;
  const x = left ? 407 : 593;
  const outer = left ? 351 : 649;
  const inner = left ? 466 : 534;
  const eyePath = left
    ? 'M 353 347 C 378 325 416 319 464 333 C 458 357 436 378 405 382 C 381 384 362 370 353 347 Z'
    : 'M 647 347 C 622 325 584 319 536 333 C 542 357 564 378 595 382 C 619 384 638 370 647 347 Z';
  const upper = left
    ? 'M 353 347 C 378 325 416 319 464 333'
    : 'M 647 347 C 622 325 584 319 536 333';
  const lower = left
    ? 'M 357 361 C 381 384 414 390 451 374'
    : 'M 643 361 C 619 384 586 390 549 374';
  const gaze = left ? -2 : 2;
  return `<g id="eye-${left ? 'left' : 'right'}">
    <path d="${eyePath}" fill="url(#irisFill)" stroke="${C.ink}" stroke-width="3.3" stroke-linejoin="round"/>
    <ellipse cx="${x + gaze}" cy="350" rx="12" ry="24" fill="#2b190f"/>
    <ellipse cx="${x + gaze}" cy="350" rx="4.2" ry="20" fill="#160c08"/>
    <ellipse cx="${x + gaze - 5.5}" cy="340" rx="4.8" ry="7.4" fill="#fffdf0" opacity=".94"/>
    <circle cx="${x + gaze + 8}" cy="361" r="2.8" fill="#ffe29a" opacity=".75"/>
    <path d="${upper}" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/>
    <path d="${lower}" fill="none" stroke="${C.inkSoft}" stroke-width="1.9" stroke-linecap="round" opacity=".72"/>
    <path d="M ${outer + (left ? 1 : -1)} 336 Q ${outer + (left ? 17 : -17)} 325 ${outer + (left ? 36 : -36)} 326" fill="none" stroke="${C.orangeDeep}" stroke-width="3.1" stroke-linecap="round" opacity=".34"/>
    <path d="M ${inner + (left ? -23 : 23)} 317 Q ${inner + (left ? -9 : 9)} 311 ${inner + (left ? 3 : -3)} 313" fill="none" stroke="${C.orangeShade}" stroke-width="2.2" stroke-linecap="round" opacity=".52"/>
  </g>`;
}
function catCore() {
  return `<g id="master-a-v3" stroke-linejoin="round">
    <g id="tail" transform="translate(720 1090) scale(.88 .9) translate(-720 -1090)">
      <path d="M 634 889 C 726 855 807 892 839 962 C 873 1037 835 1121 757 1144 C 681 1167 613 1117 604 1051 C 595 988 638 941 697 944 C 751 947 786 986 783 1033 C 781 1071 757 1098 720 1103"
        fill="none" stroke="${C.ink}" stroke-width="54" stroke-linecap="round"/>
      <path d="M 634 889 C 726 855 807 892 839 962 C 873 1037 835 1121 757 1144 C 681 1167 613 1117 604 1051 C 595 988 638 941 697 944 C 751 947 786 986 783 1033 C 781 1071 757 1098 720 1103"
        fill="none" stroke="url(#tailFill)" stroke-width="46" stroke-linecap="round"/>
      <path d="M 635 865 C 726 840 796 876 823 935 C 850 995 834 1068 777 1102 C 722 1135 659 1112 635 1060"
        fill="none" stroke="${C.orangeLight}" stroke-width="8" stroke-linecap="round" opacity=".25"/>
      <g fill="none" stroke="${C.orangeShade}" stroke-linecap="round" opacity=".9">
        <path d="M 714 874 C 713 894 721 908 735 919" stroke-width="12"/>
        <path d="M 783 917 C 773 937 776 951 789 965" stroke-width="12"/>
        <path d="M 825 986 C 810 998 806 1012 811 1028" stroke-width="12"/>
        <path d="M 806 1081 C 789 1082 777 1088 769 1099" stroke-width="11"/>
      </g>
      <path d="M 678 1113 C 703 1122 733 1120 755 1108" fill="none" stroke="${C.inkSoft}" stroke-width="3" stroke-linecap="round" opacity=".38"/>
    </g>

    <g id="hind-legs" transform="translate(500 540) scale(1.04 .9) translate(-500 -540)">
      <path d="M 405 712 C 352 725 307 775 294 842 C 277 927 315 1001 383 1041 C 430 1068 470 1063 491 1045 C 456 996 443 934 449 867 C 453 810 442 756 405 712 Z"
        fill="url(#bodyFill)" stroke="${C.ink}" stroke-width="3.8"/>
      <path d="M 595 712 C 648 725 693 775 706 842 C 723 927 685 1001 617 1041 C 570 1068 530 1063 509 1045 C 544 996 557 934 551 867 C 547 810 558 756 595 712 Z"
        fill="url(#bodyFill)" stroke="${C.ink}" stroke-width="3.8"/>
      <path d="M 327 862 C 388 842 437 871 446 931 C 455 987 412 1024 356 1015 C 315 1008 292 970 301 925 C 307 896 314 876 327 862 Z" fill="url(#legFill)" opacity=".78"/>
      <path d="M 673 862 C 612 842 563 871 554 931 C 545 987 588 1024 644 1015 C 685 1008 708 970 699 925 C 693 896 686 876 673 862 Z" fill="url(#legFill)" opacity=".78"/>
      <g fill="none" stroke="${C.orangeShade}" stroke-width="8" stroke-linecap="round" opacity=".72">
        <path d="M 328 837 C 316 865 305 893 300 925"/>
        <path d="M 354 826 C 337 853 327 884 325 912"/>
        <path d="M 672 837 C 684 865 695 893 700 925"/>
        <path d="M 646 826 C 663 853 673 884 675 912"/>
      </g>
      <path d="M 320 952 C 345 974 379 980 405 970 M 680 952 C 655 974 621 980 595 970" fill="none" stroke="${C.orangeDeep}" stroke-width="9" stroke-linecap="round" opacity=".26"/>
    </g>

    <g id="body" transform="translate(500 540) scale(1.02 .93) translate(-500 -540)">
      <path d="M 434 511 C 382 532 349 577 337 637 C 322 712 330 795 354 866 C 380 944 428 1008 500 1024 C 572 1008 620 944 646 866 C 670 795 678 712 663 637 C 651 577 618 532 566 511 C 544 529 524 537 500 537 C 476 537 456 529 434 511 Z"
        fill="url(#bodyFill)" stroke="${C.ink}" stroke-width="3.8"/>
      <path d="M 389 554 C 353 603 345 680 360 746 C 370 794 381 827 390 854" fill="none" stroke="${C.orangeLight}" stroke-width="22" stroke-linecap="round" opacity=".22" filter="url(#bodyBlur)"/>
      <path d="M 612 575 C 644 622 654 700 641 776 C 633 823 622 859 611 888" fill="none" stroke="${C.orangeDeep}" stroke-width="28" stroke-linecap="round" opacity=".18" filter="url(#bodyBlur)"/>

      <g id="body-stripes" fill="none" stroke="${C.orangeShade}" stroke-width="7" stroke-linecap="round" opacity=".76">
        <path d="M 366 665 Q 387 676 398 694"/>
        <path d="M 354 708 Q 378 718 391 739"/>
        <path d="M 347 756 Q 371 763 386 781"/>
        <path d="M 634 665 Q 613 676 602 694"/>
        <path d="M 646 708 Q 622 718 609 739"/>
        <path d="M 653 756 Q 629 763 614 781"/>
      </g>

      <path id="chest-fluff" d="M 455 522 C 465 550 479 565 500 572 C 521 565 535 550 545 522 C 568 548 582 585 585 632 C 590 711 578 807 550 902 C 534 949 516 978 500 990 C 484 978 466 949 450 902 C 422 807 410 711 415 632 C 418 585 432 548 455 522 Z"
        fill="url(#creamFill)" stroke="${C.inkSoft}" stroke-width="2.2"/>
      <path d="M 453 527 L 441 558 L 462 550 L 454 584 L 477 567 L 476 596 L 500 574 L 524 596 L 523 567 L 546 584 L 538 550 L 559 558 L 547 527" fill="none" stroke="${C.creamShade}" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>
      <path d="M 441 660 C 436 746 443 834 466 906 C 474 932 487 956 500 969" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" opacity=".35"/>
      <path d="M 562 654 C 570 740 559 835 532 910" fill="none" stroke="${C.creamShade}" stroke-width="6" stroke-linecap="round" opacity=".42"/>
    </g>

    <g id="front-legs" transform="translate(500 650) scale(.93 .92) translate(-500 -650)">
      <path d="M 446 664 C 416 693 401 742 400 800 C 399 870 403 947 414 1010 C 419 1039 446 1055 473 1044 C 493 1036 501 1017 498 990 C 490 921 486 856 487 798 C 489 739 479 694 462 666 C 457 660 451 660 446 664 Z"
        fill="url(#legFill)" stroke="${C.ink}" stroke-width="3.8"/>
      <path d="M 554 664 C 584 693 599 742 600 800 C 601 870 597 947 586 1010 C 581 1039 554 1055 527 1044 C 507 1036 499 1017 502 990 C 510 921 514 856 513 798 C 511 739 521 694 538 666 C 543 660 549 660 554 664 Z"
        fill="url(#legFill)" stroke="${C.ink}" stroke-width="3.8"/>
      <path d="M 430 706 C 421 755 421 816 427 869" fill="none" stroke="${C.orangeLight}" stroke-width="6" stroke-linecap="round" opacity=".35"/>
      <path d="M 570 706 C 579 755 579 816 573 869" fill="none" stroke="${C.orangeLight}" stroke-width="6" stroke-linecap="round" opacity=".35"/>
      <path d="M 477 708 C 488 754 493 812 493 865 M 523 708 C 512 754 507 812 507 865" fill="none" stroke="${C.orangeShade}" stroke-width="2.8" stroke-linecap="round" opacity=".4"/>

      <g id="paws">
        <path d="M 397 1019 C 410 1004 437 998 465 1005 C 493 1011 507 1029 503 1054 C 499 1081 474 1098 443 1098 C 409 1098 383 1081 382 1058 C 381 1042 385 1029 397 1019 Z"
          fill="url(#creamFill)" stroke="${C.ink}" stroke-width="3.2"/>
        <path d="M 603 1019 C 590 1004 563 998 535 1005 C 507 1011 493 1029 497 1054 C 501 1081 526 1098 557 1098 C 591 1098 617 1081 618 1058 C 619 1042 615 1029 603 1019 Z"
          fill="url(#creamFill)" stroke="${C.ink}" stroke-width="3.2"/>
        <g fill="none" stroke="${C.creamShade}" stroke-width="2.4" stroke-linecap="round">
          <path d="M 419 1034 C 416 1050 416 1063 420 1076"/>
          <path d="M 443 1028 C 441 1048 441 1065 444 1081"/>
          <path d="M 467 1032 C 469 1049 468 1063 465 1077"/>
          <path d="M 581 1034 C 584 1050 584 1063 580 1076"/>
          <path d="M 557 1028 C 559 1048 559 1065 556 1081"/>
          <path d="M 533 1032 C 531 1049 532 1063 535 1077"/>
        </g>
      </g>
    </g>

    <g id="head" transform="translate(0 16) translate(500 350) scale(.9) translate(-500 -350)">
      <g id="ears">
        <path d="M 352 281 C 327 234 303 179 284 111 C 280 96 292 84 307 91 C 351 113 392 139 426 173 C 439 186 436 201 424 211 C 397 232 374 255 363 286 Z"
          fill="url(#earFill)" stroke="${C.ink}" stroke-width="3.8" stroke-linejoin="round"/>
        <path d="M 648 281 C 673 234 697 179 716 111 C 720 96 708 84 693 91 C 649 113 608 139 574 173 C 561 186 564 201 576 211 C 603 232 626 255 637 286 Z"
          fill="url(#earFill)" stroke="${C.ink}" stroke-width="3.8" stroke-linejoin="round"/>
        <path d="M 342 248 C 322 204 305 158 294 124 C 318 142 345 162 370 185 C 374 208 366 228 356 246 Z"
          fill="${C.pink}" stroke="${C.pinkDeep}" stroke-width="2.2" opacity=".95"/>
        <path d="M 658 248 C 678 204 695 158 706 124 C 682 142 655 162 630 185 C 626 208 634 228 644 246 Z"
          fill="${C.pink}" stroke="${C.pinkDeep}" stroke-width="2.2" opacity=".95"/>
        <path d="M 307 145 C 301 125 298 111 299 102 M 693 145 C 699 125 702 111 701 102" fill="none" stroke="#fff4d5" stroke-width="4" stroke-linecap="round" opacity=".58"/>
        <path d="M 357 273 C 368 264 379 265 388 272 M 643 273 C 632 264 621 265 612 272" fill="none" stroke="${C.orangeShade}" stroke-width="4" stroke-linecap="round" opacity=".55"/>
      </g>

      <g id="head-shape">
        <path d="M 500 174 C 427 173 359 191 317 230 C 277 267 269 322 282 371 C 294 417 322 460 365 491 C 409 523 456 538 500 538 C 544 538 591 523 635 491 C 678 460 706 417 718 371 C 731 322 723 267 683 230 C 641 191 573 173 500 174 Z"
          fill="url(#headFill)" stroke="${C.ink}" stroke-width="4.2"/>
        <path d="M 333 300 C 348 265 375 239 414 223 C 444 211 475 205 500 205 C 525 205 556 211 586 223 C 625 239 652 265 667 300" fill="none" stroke="${C.orangeLight}" stroke-width="20" stroke-linecap="round" opacity=".18" filter="url(#bodyBlur)"/>
        <path d="M 340 431 C 395 474 447 495 500 499 C 553 495 605 474 660 431" fill="none" stroke="${C.orangeDeep}" stroke-width="18" stroke-linecap="round" opacity=".14" filter="url(#bodyBlur)"/>
        <ellipse cx="500" cy="357" rx="202" ry="153" fill="url(#cheekLight)"/>

        <g id="cheek-tufts">
          <path d="M 323 342 C 299 352 282 368 274 388 C 291 383 305 388 313 399 C 299 411 292 426 295 442 C 312 434 327 439 337 451 C 326 467 327 483 336 496 C 352 480 365 476 377 478" fill="url(#headFill)" stroke="${C.ink}" stroke-width="2.8"/>
          <path d="M 677 342 C 701 352 718 368 726 388 C 709 383 695 388 687 399 C 701 411 708 426 705 442 C 688 434 673 439 663 451 C 674 467 673 483 664 496 C 648 480 635 476 623 478" fill="url(#headFill)" stroke="${C.ink}" stroke-width="2.8"/>
        </g>


        <g id="forehead-stripes" fill="none" stroke="${C.orangeShade}" stroke-linecap="round">
          <path d="M 446 190 C 443 218 449 242 462 262" stroke-width="8" opacity=".88"/>
          <path d="M 475 184 C 471 214 474 239 483 258" stroke-width="8" opacity=".88"/>
          <path d="M 500 179 C 500 207 500 232 500 251" stroke-width="7" opacity=".76"/>
          <path d="M 525 184 C 529 214 526 239 517 258" stroke-width="8" opacity=".88"/>
          <path d="M 554 190 C 557 218 551 242 538 262" stroke-width="8" opacity=".88"/>
          <path d="M 405 207 C 407 225 412 240 422 253 M 595 207 C 593 225 588 240 578 253" stroke-width="5.2" opacity=".62"/>
          <path d="M 309 333 C 328 339 341 350 349 365 M 691 333 C 672 339 659 350 651 365" stroke-width="5.4" opacity=".65"/>
          <path d="M 722 346 C 708 350 699 357 693 366 M 278 346 C 292 350 301 357 307 366" stroke-width="3.8" opacity=".45"/>
        </g>
      </g>

      <g id="eyes">${eye(-1)}${eye(1)}</g>

      <g id="muzzle">
        <path d="M 500 401 C 490 401 481 405 476 412 C 487 416 495 422 500 430 C 505 422 513 416 524 412 C 519 405 510 401 500 401 Z" fill="${C.pink}" stroke="${C.pinkDeep}" stroke-width="1.8"/>
        <path d="M 500 430 C 500 440 491 442 485 436 C 478 451 464 458 453 451 M 500 430 C 500 440 509 442 515 436 C 522 451 536 458 547 451" fill="none" stroke="${C.ink}" stroke-width="2.3" stroke-linecap="round"/>
        <ellipse cx="467" cy="443" rx="36" ry="24" fill="url(#creamFill)"/>
        <ellipse cx="533" cy="443" rx="36" ry="24" fill="url(#creamFill)"/>
        <path d="M 431 441 C 446 425 475 422 491 438" fill="none" stroke="${C.inkSoft}" stroke-width="1.8" stroke-linecap="round" opacity=".62"/>
        <path d="M 569 441 C 554 425 525 422 509 438" fill="none" stroke="${C.inkSoft}" stroke-width="1.8" stroke-linecap="round" opacity=".62"/>
        <path d="M 434 454 C 452 461 473 461 493 451 C 498 449 502 449 507 451 C 527 461 548 461 566 454" fill="none" stroke="${C.creamShade}" stroke-width="1.9" stroke-linecap="round" opacity=".78"/>
        <path d="M 474 471 C 483 478 493 481 500 481 C 507 481 517 478 526 471 C 517 493 508 501 500 501 C 492 501 483 493 474 471 Z" fill="url(#creamFill)" opacity=".72"/>
        <g fill="${C.orangeDeep}" opacity=".36">
          <circle cx="438" cy="431" r="1.8"/><circle cx="451" cy="429" r="1.6"/><circle cx="464" cy="432" r="1.5"/>
          <circle cx="536" cy="432" r="1.5"/><circle cx="549" cy="429" r="1.6"/><circle cx="562" cy="431" r="1.8"/>
        </g>
      </g>

      <g id="whiskers" fill="none" stroke="${C.inkSoft}" stroke-linecap="round" opacity=".84">
        <path d="M 419 447 C 358 430 302 426 249 435" stroke-width="2.3"/>
        <path d="M 420 458 C 358 456 305 465 257 483" stroke-width="2.1"/>
        <path d="M 426 468 C 375 481 332 500 298 527" stroke-width="1.8"/>
        <path d="M 581 447 C 642 430 698 426 751 435" stroke-width="2.3"/>
        <path d="M 580 458 C 642 456 695 465 743 483" stroke-width="2.1"/>
        <path d="M 574 468 C 625 481 668 500 702 527" stroke-width="1.8"/>
      </g>

      <path d="M 315 331 C 304 343 296 354 290 367 M 685 331 C 696 343 704 354 710 367" fill="none" stroke="#fff1c6" stroke-width="4" stroke-linecap="round" opacity=".28"/>
      <path d="M 305 284 C 308 307 315 327 326 343" fill="none" stroke="${C.orangeDeep}" stroke-width="10" stroke-linecap="round" opacity=".17" filter="url(#bodyBlur)"/>
    </g>

    <g id="neck-shadow" transform="translate(0 16)" filter="url(#bodyBlur)" opacity=".3">
      <path d="M 407 520 C 444 558 473 571 500 571 C 527 571 556 558 593 520 C 571 554 547 587 500 594 C 453 587 429 554 407 520 Z" fill="${C.orangeDeep}"/>
    </g>
  </g>`;
}

const cat = catCore();

const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200" viewBox="0 0 1600 1200">
  ${defs}
  <rect width="1600" height="1200" fill="url(#paperFill)"/>
  <text x="58" y="58" font-family="Microsoft YaHei, Arial" font-size="29" font-weight="900" fill="${C.ink}">FishCat Master 01 · A 温和圆脸 · 正坐</text>
  <text x="58" y="84" font-family="Microsoft YaHei, Arial" font-size="14" fill="${C.muted}">V4 角色规格母版 · 2D 卡通写实 · 70% 成年猫结构 + 30% 卡通神态</text>
  <g transform="translate(1512 54)">
    <circle r="27" fill="${C.orange}" stroke="${C.ink}" stroke-width="3"/>
    <text x="0" y="10" text-anchor="middle" font-family="Arial" font-size="27" font-weight="900" fill="${C.ink}">A</text>
  </g>

  <rect x="58" y="112" width="1044" height="1024" rx="30" fill="${C.panel}" stroke="${C.edge}" stroke-width="2"/>
  <text x="86" y="148" font-family="Microsoft YaHei, Arial" font-size="14" font-weight="800" fill="${C.muted}">01 / HERO POSE · 正面正坐 · 默认待机</text>
  <ellipse cx="580" cy="1048" rx="330" ry="28" fill="${C.ink}" opacity=".12" filter="url(#softShadow)"/>
  <g transform="translate(80 125) scale(.84)">${cat}</g>

  <g transform="translate(86 1060)" font-family="Microsoft YaHei, Arial" font-size="13" fill="${C.muted}">
    <circle cx="8" cy="8" r="7" fill="${C.orange}"/><text x="24" y="13">柔和矢量轮廓</text>
    <circle cx="180" cy="8" r="7" fill="${C.orangeLight}"/><text x="196" y="13">分层明暗与少量毛束</text>
    <circle cx="382" cy="8" r="7" fill="${C.cream}"/><text x="398" y="13">透明背景，可直接作 AI 重绘参考</text>
  </g>

  <g transform="translate(1132 112)">
    <rect width="410" height="274" rx="24" fill="${C.panel}" stroke="${C.edge}" stroke-width="2"/>
    <text x="24" y="35" font-family="Microsoft YaHei, Arial" font-size="15" font-weight="800" fill="${C.muted}">FACE LOCK / 正脸锁形</text>
    <g transform="translate(205 146) scale(.37) translate(-500 -370)">${cat}</g>
    <text x="24" y="248" font-family="Microsoft YaHei, Arial" font-size="12" fill="${C.muted}">小头身比、短口鼻、杏仁眼与三角立耳在后续姿态中保持不变。</text>
  </g>

  <g transform="translate(1132 408)">
    <rect width="410" height="372" rx="24" fill="${C.panel}" stroke="${C.edge}" stroke-width="2"/>
    <text x="24" y="35" font-family="Microsoft YaHei, Arial" font-size="15" font-weight="800" fill="${C.muted}">FIVE ANCHORS / 第一识别锚点</text>
    <g font-family="Microsoft YaHei, Arial" fill="${C.ink}">
      <g transform="translate(24 66)"><circle cx="14" cy="12" r="14" fill="${C.orangeLight}"/><text x="14" y="17" text-anchor="middle" font-size="12" font-weight="900">1</text><text x="40" y="10" font-size="16" font-weight="800">三角立耳，耳尖略圆</text><text x="40" y="31" font-size="12" fill="${C.muted}">宽耳根与耳内软毛，绝不垂耳</text></g>
      <g transform="translate(24 128)"><circle cx="14" cy="12" r="14" fill="${C.orangeLight}"/><text x="14" y="17" text-anchor="middle" font-size="12" font-weight="900">2</text><text x="40" y="10" font-size="16" font-weight="800">成年圆脸，不幼态化</text><text x="40" y="31" font-size="12" fill="${C.muted}">脸颊宽，但保留清晰下颌、颈与胸</text></g>
      <g transform="translate(24 190)"><circle cx="14" cy="12" r="14" fill="${C.orangeLight}"/><text x="14" y="17" text-anchor="middle" font-size="12" font-weight="900">3</text><text x="40" y="10" font-size="16" font-weight="800">短平口鼻，小粉鼻</text><text x="40" y="31" font-size="12" fill="${C.muted}">胡须垫紧凑，禁止狗嘴与长吻</text></g>
      <g transform="translate(24 252)"><circle cx="14" cy="12" r="14" fill="${C.orangeLight}"/><text x="14" y="17" text-anchor="middle" font-size="12" font-weight="900">4</text><text x="40" y="10" font-size="16" font-weight="800">琥珀杏仁眼，竖直瞳孔</text><text x="40" y="31" font-size="12" fill="${C.muted}">眼神稳定，靠眼睑、视线和眉部小动作演戏</text></g>
      <g transform="translate(24 314)"><circle cx="14" cy="12" r="14" fill="${C.orangeLight}"/><text x="14" y="17" text-anchor="middle" font-size="12" font-weight="900">5</text><text x="40" y="10" font-size="16" font-weight="800">长尾与四爪完整可见</text><text x="40" y="31" font-size="12" fill="${C.muted}">尾巴从右侧环绕，默认读作安静待机</text></g>
    </g>
  </g>

  <g transform="translate(1132 798)">
    <rect width="410" height="338" rx="24" fill="${C.panel}" stroke="${C.edge}" stroke-width="2"/>
    <text x="24" y="35" font-family="Microsoft YaHei, Arial" font-size="15" font-weight="800" fill="${C.muted}">SCALE &amp; COLOR / 缩小与色板</text>
    <g transform="translate(28 60)">
      <rect width="100" height="112" rx="14" fill="#f7efe4" stroke="${C.edge}"/>
      <g transform="translate(50 91) scale(.066) translate(-500 -600)">${cat}</g><text x="50" y="104" text-anchor="middle" font-family="Arial" font-size="11" fill="${C.muted}">64px</text>
    </g>
    <g transform="translate(145 52)">
      <rect width="100" height="120" rx="14" fill="#f7efe4" stroke="${C.edge}"/>
      <g transform="translate(50 98) scale(.1) translate(-500 -600)">${cat}</g><text x="50" y="112" text-anchor="middle" font-family="Arial" font-size="11" fill="${C.muted}">96px</text>
    </g>
    <g transform="translate(262 44)">
      <rect width="114" height="128" rx="14" fill="#f7efe4" stroke="${C.edge}"/>
      <g transform="translate(57 104) scale(.134) translate(-500 -600)">${cat}</g><text x="57" y="120" text-anchor="middle" font-family="Arial" font-size="11" fill="${C.muted}">128px</text>
    </g>
    <text x="28" y="202" font-family="Microsoft YaHei, Arial" font-size="13" font-weight="800" fill="${C.ink}">建议拆层</text>
    <text x="28" y="226" font-family="Microsoft YaHei, Arial" font-size="12" fill="${C.muted}">身体 · 后腿 · 前腿 · 尾巴 · 头 · 耳 · 眼 · 口鼻 · 胡须 · 阴影</text>
    <g transform="translate(28 254)">
      <rect width="24" height="24" rx="5" fill="${C.orange}"/><rect x="34" width="24" height="24" rx="5" fill="${C.orangeShade}"/><rect x="68" width="24" height="24" rx="5" fill="${C.orangeLight}"/><rect x="102" width="24" height="24" rx="5" fill="${C.pink}"/><rect x="136" width="24" height="24" rx="5" fill="${C.ink}"/><rect x="170" width="24" height="24" rx="5" fill="${C.cream}" stroke="${C.edge}"/><text x="208" y="17" font-family="Arial" font-size="11" fill="${C.muted}">PALETTE</text>
    </g>
    <text x="28" y="307" font-family="Microsoft YaHei, Arial" font-size="11" fill="${C.muted}">母版只锁结构与识别点，最终精修不照抄线条。</text>
  </g>
</svg>`;

const catAsset = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1200" viewBox="0 0 1000 1200">
  ${defs}
  <ellipse cx="535" cy="1140" rx="310" ry="24" fill="#4a2c16" opacity=".12" filter="url(#softShadow)"/>
  ${cat}
</svg>`;

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'master-01-sit-v4.svg'), sheet, 'utf8');
fs.writeFileSync(path.join(outDir, 'master-01-sit-v4.html'), `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:1600px;height:1200px;overflow:hidden;background:#f2eee7}svg{display:block}</style></head><body>${sheet}</body></html>`, 'utf8');
fs.writeFileSync(path.join(outDir, 'master-01-sit-cat-v4.svg'), catAsset, 'utf8');
fs.writeFileSync(path.join(outDir, 'master-01-sit-cat-v4.html'), `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:1000px;height:1200px;overflow:hidden;background:transparent}svg{display:block}</style></head><body>${catAsset}</body></html>`, 'utf8');
console.log('generated v4 SVG/HTML');
