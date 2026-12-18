// =====================================================================
// 가치택일 엔진: 만세력(사주·절기·음력) · 손없는날 · 생기복덕 · 황도 · 건제12신 · 점수
// 브라우저와 Node 양쪽에서 동작 (음력 변환: korean-lunar-calendar, KASI 기준)
// 사주 계산 부분은 가치작명소 엔진과 같은 방식(태양 황경 절기, 율리우스 적일 일주)
// =====================================================================
(function (root) {
  'use strict';
  const KLC = root.KoreanLunarCalendar || (typeof require === 'function' ? require('./lunar.js') : null);

  // ---------- 기본 상수 ----------
  const STEMS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
  const STEMS_KO = ['갑','을','병','정','무','기','경','신','임','계'];
  const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  const BRANCHES_KO = ['자','축','인','묘','진','사','오','미','신','유','술','해'];
  const ANIMALS = ['쥐','소','호랑이','토끼','용','뱀','말','양','원숭이','닭','개','돼지'];
  const STEM_EL = ['木','木','火','火','土','土','金','金','水','水'];
  const BRANCH_EL = ['水','土','木','木','土','火','火','土','金','金','土','水'];
  const ELS = ['木','火','土','金','水'];
  const EL_KO = { 木:'목', 火:'화', 土:'토', 金:'금', 水:'수' };
  const GEN = { 木:'火', 火:'土', 土:'金', 金:'水', 水:'木' };   // 상생: A가 B를 낳음
  const CTRL = { 木:'土', 土:'水', 水:'火', 火:'金', 金:'木' };  // 상극: A가 B를 누름
  const mod = (n, m) => ((n % m) + m) % m;
  const WEEK = ['일','월','화','수','목','금','토'];

  // ---------- 날짜/천문 ----------
  function jdn(y, m, d) { // 그레고리력 → 율리우스 적일(정수)
    const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }
  function fromJdn(J) { // 율리우스 적일 → {y,m,d}
    const a = J + 32044, b = Math.floor((4 * a + 3) / 146097), c = a - Math.floor(146097 * b / 4);
    const d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor(1461 * d / 4), m = Math.floor((5 * e + 2) / 153);
    return { y: 100 * b + d - 4800 + Math.floor(m / 10), m: m + 3 - 12 * Math.floor(m / 10), d: e - Math.floor((153 * m + 2) / 5) + 1 };
  }
  function sunLongitude(jd) { // 태양 겉보기 황경(도) — Meeus 저정밀 공식(오차 약 0.01°)
    const T = (jd - 2451545.0) / 36525, r = Math.PI / 180;
    const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M * r)
            + (0.019993 - 0.000101 * T) * Math.sin(2 * M * r) + 0.000289 * Math.sin(3 * M * r);
    const om = 125.04 - 1934.136 * T;
    return mod(L0 + C - 0.00569 - 0.00478 * Math.sin(om * r), 360);
  }
  const JIEQI = ['입춘','경칩','청명','입하','망종','소서','입추','백로','한로','입동','대설','소한'];
  // 12절(월이 바뀌는 순간) 정밀 표: 1948~2052년, VSOP87(ephem)로 계산하고 寿星天文历(sxtwl)과 1분 안으로 맞는지 확인한 값
  // 6글자 36진수 = 1900-01-01 00:00 UTC부터의 분. 첫 값은 소한(황경 285°), 이후 30°씩
  const JQ_L0 = 285, JQ_RAW = '0f18wo0f25o60f32qm0f40b90f4ygs0f5x490f6w1k0f7uxq0f8ti50f9rjk0fap070fblzq0fciq50fdfhn0feck30ffa4s0fg8ad0fh6xv0fi5v80fj4rf0fk3bu0fl1db0flyu00fmvtl0fnsk30fopbl0fpmdz0fqjyk0fri410fsgrf0ftfop0fuekv0fvd5a0fwb6s0fx8nk0fy5na0fz2du0fzz5d0g0w7r0g1ts90g2rxl0g3qkx0g4pi60g5oee0g6myu0g7l0c0g8ih30g9fgq0gac7a0gb8yt0gc6170gd3lr0ge1r60gf0el0gfzbx0ggy870ghwsq0giuu80gjsay0gkpaj0glm120gmism0gnfv20godfp0gpbl40gqa8g0gr95n0gs81r0gt6m50gu4nm0gv24d0gvz410gwvul0gxsm70gypop0gzn9b0h0leq0h1k210h2iz70h3hvb0h4gfq0h5eh90h6by30h78xs0h85oc0h92fu0h9zi70hax2r0hbv860hctvk0hdssu0herp20hfq9k0hgob40hhlrx0hiirn0hjfi60hkc9o0hl9c00hm6wj0hn51y0ho3pc0hp2mm0hq1is0hr0370hry4o0hsvle0htsl20hupbm0hvm370hwj5m0hxgq70hyevm0hzdj10i0cgc0i1bck0i29x00i37yi0i45f80i52ew0i5z5g0i6vx10i7szh0i8qk00i9opd0ianco0ibm9y0icl650idjqn0iehs70iff900igc8q0ih8za0ii5qu0ij2t90ik0dr0ikyj30ilx6c0imw3k0inuzs0iotkc0iprly0iqp2q0irm2d0isisu0itfkb0iucmo0iva780iw8cn0ix7010iy5xd0iz4to0j03e90j11fx0j1ywq0j2vwe0j3smv0j4pea0j5mgn0j6k160j7i6l0j8gty0j9fr70jaend0jbd7t0jcb9f0jd8qa0je5q20jf2gn0jfz850jgwah0jhtuy0jis0a0jjqnj0jkpkr0jlogy0jmn1f0jnl320joijz0jpfjt0jqcae0jr91w0js6450jt3oj0ju1ts0jv0h30jvzee0jwyaq0jxwvc0jyux00jzsdw0k0pdp0k1m4a0k2ivt0k3fy40k4dii0k5bnr0k6ab00k79880k884g0k96p00ka4qm0kb27f0kbz750kcvxq0kdspa0keprp0kfnc70kglhi0khk4q0kij1y0kjhy50kkgio0klekb0kmc170kn90x0ko5ri0kp2j20kpzlf0kqx5x0krvb70kstye0ktsvj0kurrp0kvqc80kwodx0kxluv0kyiuq0kzflc0l0ccv0l19f60l26zl0l354u0l43s00l52p50l61lb0l705u0l7y7h0l8vod0l9so50lapeq0lbm670lcj8i0ldgsx0leey80lfdlj0lgciu0lhbf30li9zo0lj81a0lk5i50ll2hw0llz8h0lmvzz0lnt2b0loqmr0lpos20lqnfc0lrmck0lsl8q0ltjt70luhut0lvfbn0lwcbf0lx9220ly5tm0lz2vy0m00ge0m0ylm0m1x8s0m2w5z0m3v260m4tmq0m5roe0m6p5a0m7m510m8ivl0m9fn10macpb0mba9o0mc8ew0md7250me5zf0mf4vs0mg3gi0mh1ib0mhyz90mivz00mjspi0mkpgw0mlmj40mmk3h0mni8p0mogvy0mpft70mqeph0mrda30msbbu0mt8sr0mu5sj0mv2j10mvzag0mwwcp0mxtx20mys2a0mzqpj0n0pms0n1oj10n2n3n0n3l5f0n4img0n5fma0n6ccw0n794c0n866j0n93qt0na1vy0nb0j40nbzgb0ncycl0ndwx90neuz30nfsg60ngpg50nhm6t0niiyb0njg0i0nkdkq0nlbpr0nmacu0nn9a00no8690np6qx0nq4sq0nr29r0nrz9m0nsw090ntsrr0nupu00nvnea0nwljf0nxk6j0nyj3r0nzi020o0gks0o1emm0o2c3n0o393h0o45u30o52ll0o5znw0o6x8a0o7vdg0o8u0k0o9sxo0oartu0obqeg0ocog80odlxa0oeix70offnv0ogcff0oh9hq0oi7230oj5790ok3ub0ol2rd0om1ni0on0820ony9v0oovqy0opsqw0oqphj0orm900osjb80otgvi0ouf0n0ovdnt0owcl10oxbhb0oya200oz83u0p05kx0p12ku0p1zbh0p2w2x0p3t540p4qpf0p5oul0p6nhs0p7mf00p8lb90p9jvu0pahxj0pbfei0pcced0pd9510pe5wj0pf2yt0pg0j50pgyob0phxbh0piw8o0pjv4x0pktpj0plrra0pmp880pnm830poiyq0ppfq90pqcsj0pract0ps8hw0pt7500pu6270pv4yi0pw3j80px1l20pxz240pyw200pzssn0q0pk40q1mmb0q2k6k0q3ibn0q4gyq0q5fvv0q6es60q7dcw0q8ber0q98vs0qa5vm0qb2m50qbzdj0qcwfp0qdtzy0qes530qfqs90qgpph0qholu0qin6m0qjl8j0qkipl0qlfpg0qmcfz0qn97c0qo69g0qp3tq0qq1yv0qr0m00qrzj70qsyfg0qtx050quv210qvsj50qwpj40qxm9s0qyj180qzg3c0r0dni0r1bsj0r2afl0r39cp0r488y0r56tn0r64vj0r72cp0r7zcp0r8w3d0r9sus0rapwu0rbngw0rcllu0rdk8v0rej630rfi2h0rggnc0rhepc0ric6i0rj96g0rk5x30rl2oj0rlzqn0rmxar0rnvfq0rou2r0rpszx0rqrw80rrqh00rsoix0rtm010ruizy0rvfqm0rwci30rx9ka0ry74i0rz59i0s03wh0s12tk0s21ps0s30ai0s3ycf0s4vtl0s5stl0s6pk90s7mbq0s8jdv0s9gy10saf300sbdpy0sccn10sdbja0sea420sf8620sg5nb0sh2ne0shze40siw5k0sjt7o0skqrt0slowr0smnjq0snmgt0sold10spjxr0sqhzp0srfgw0sscgw0st97k0su5z00sv3140sw0l90swyq90sxxda0sywag0szv6s0t0tri0t1rtf0t2pal0t3mak0t4j180t5fsp0t6cuu0t7af10t88k20t97730ta6480tb50i0tc3l80td1n40tdz490tew4a0tfsv00tgpmj0thmoq0tik8w0tjidu0tkh0t0tlfxw0tmeu40tndev0tobgt0tp8y00tq5xz0tr2om0trzg10tswi40ttu280tus760tvqu70twprd0txons0tyn8p0tzlar0u0irz0u1fry0u2cij0u399w0u46by0u53w20u62120u70o50u7zlc0u8yhp0u9x2i0uav4j0ubslq0ucplq0udmcc0uej3q0ufg5s0ugdpw0uhbuw0uiahx0uj9f20uk8bc0ul6w50um4y50un2ff0unzfh0uow660upsxl0uqpzl0urnjl0uslof0utkbe0uuj8j0uvi4w0uwgps0uxerw0uyc980uz99d0v06050v12rl0v1ztm0v2xdl0v3vid0v4u590v5t2d0v6ryq0v7qjm0v8olo0v9m2y0vaj2z0vbftp0vccl40vd9n70ve7780vf5c20vg3yz0vh2w20vi1sf0vj0db0vjyfe0vkvwo0vlswp0vmpnd0vnmet0vojgw0vph100vqf5x0vrdsu0vscpv0vtbm40vua6y0vv8910vw5qd0vx2qh0vxzh70vyw8o0vztar0w0quu0w1ozp0w2nml0w3mjk0w4lfr0w5k0j0w6i2l0w7fjy0w8ck20w99as0wa6250wb3450wc0o50wcysz0wdxfw0wewd00wfv9c0wgtu80whrwd0wipdp0wjmdt0wkj4i0wlfvw0wmcxw0wnahv0wo8mr0wp79q0wq66v0wr5380ws3o10wt1q10wtz7a0wuw7d0wvsy30wwppj0wxmrl0wykbm0wzigh0x0h3e0x1g0h0x2ews0x3dhl0x4bjl0x590u0x660x0x72rn0x7zj30x8wl50x9u530xas9v0xbqwp0xcpts0xdoq50xenb30xfld90xgiun0xhfur0xiclg0xj9cu0xk6eu0xl3yt0xm23k0xn0qf0xnzni0xoyjv0xpx4u0xqv6z0xrsoc0xspoe0xtmf10xuj6c0xvg8b0xwdsa0xxbx40xyak00xz9h30y08dg0y16ye0y250l0y32hy0y3zi20y4w8q0y5t020y6q1z0y7nly0y8lqr0y9kdn0yajaq0ybi710ycgry0ydeu40yecbk0yf9bs0yg62l0yh2u00yhzvy0yixfu0yjvkk0yku7e0ylt4f0yms0p0ynqll0yoonq0ypm560yqj5e0yrfw60yscnl0yt9pi0yu79c0yv5dz0yw40s0yx2xu0yy1ua0yz0fa0yzyhj0z0vyz0z1sz50z2ppw0z3mha0z4jj90z5h360z6f7w0z7duq0z8crt0z9bo70zaa950zb8bc0zc5sq0zd2sv0zdzjm0zewb10zftd30zgqx20zhp1u0zinon0zjmln0zklhx0zlk2s0zmi4y0znfme0zocmk0zp9dc0zq64r0zr36q0zs0qn0zsyvc0ztxi30zuwf30zvvbf0zwtwe0zxryo0zypg70zzmgg100j78101fym102d0k103akf1048p51057by10669010755e1083qc1091sj109z9z10awa510bt0w10cpsa10dmu710eke410fiiu10gh5p10hg2s10iez510jdk310kbm910l93o10m63t10n2uk10nzly10ownx10pu7t10qscj10rqzd10spwf10toss10undr10vlfy10wixe10xfxl10ycod10z9fs1106hs11141p11226d1130t5113zq6114ymj115x7i116v9r117sr8118pre119mi311aj9e11bgba11cdv311dbzr11eamj11f9jl11g8g111h71511i53i11j2l011jzl611kwbu11lt3311mq4x11nnoq11oltf11pkgb11qjdf11ri9u11sguw11tex711uceq11v9ex11w65n11x2wz11xzyu11yxin11zvnb120ua4121t76122s3i123qoh124oqr125m8b126j8l127fze128cqr1299sk12a7c812b5gq12c43e12d30e12e1wt12f0hw12fyka12gw1x12ht2a12ipt512jmki12kjmc12lh6112mfaj12ndx612ocu712pbqn12qabr12r8e412s5vn12t2vx12tzmp12uwe312vtfz12wqzq12xp4a12ynqy12zmnw130lk9131k5b132i7o133fp8134cph1359g913667m13739j1380tc138yxx139xkl13awhh13bvds13ctys13ds1513epis13fmj413gj9z13hg1e13id3b13jan413k8rp13l7ec13m6b913n57j13o3sh13p1ut13pzcg13qwcs13rt3m13spuy13tmwr13ukgh13vil113wh7q13xg4p13yf1313zdm4140boh14196214266d1432x6143zoj144wqd145ua3146seo147r1g148pyi149oux14anfy14bli814cizr14dg0014ecqu14f9i814g6k514h43y14i28k14j0va14jzsa14kyoo14lx9o14mvby14nsth14optq14pmki14qjbw14rgdr14sdxh14tc1y14uaok14v9lj14w8hz14x73514y55l14z2n814zznj150web151t5m152q7f153nr4154lvn155kic156jfd157ibv158gx2159ezj15ach515b9hf15c68415d2zd15e01415exkt15fvpe15guc415ht9515is5l15jqqq15kot615lmau15mjb515ng1w15oct515p9uw15q7ek15r5j215s45p15t32p15u1z415v0k815vymq15ww4h15xt4x15ypvs15zmn5160jow161h8i162fcx163dzj164cwi165bsx166ae21678gj1685y91692yo169zpj16awgv16btil16cr2616dp6j16ent316fmq116glmi16hk7q16iia916jfs016kcsd16l9j716m6aj16n3cb16o0vy16oz0d16pxmz16qwjx16rvgd16su1j16ts4116uplq16vmm416wjcy16xg4b16yd6616zapw1708ud1717gz1726dv1735a71743v91751xp175zfg176wfv177t6q178py3179mzv17akjh17binv17chad17dg7817ef3l17fdoq17gbr917h99217i69k17j30g17jzrs17kwtj17lud317mshi17nr4317oq1217poxi17qnio17rll517sj2u17tg3917ucu317v9lf17w6n717x46t17y2b917z0xw17zzuv180yra181xce182vet183swh184pwu185mno186jf1187ggt188e0g189c4u18aare18b9oa18c8ko18d75t18e58b18f2q118fzqf18gwhb18ht8o18iqah18jnu418klyj18lkl218mjhz18nief18ogzl18pf2418qcjv18r9k918s6b118t32a18u03z18uxnk18vvry18wuei18xtbg18ys7w18zqt6190ovr191mdj192jdx193g4o194cvw1959xj1967h31975lh19848419935419a21k19b0ms19bypd19cw7519dt7l19epye19fmpo19gjrd19hhax19iffb19je1x19kcyw19lbvb19magh19n8j019o60t19p31b19pzs719qwji19rtl519sr4k19tp8s19unv819vms419wlol19xk9v19yici19zfue1a0cux1a19lu1a26d51a33et1a40y81a4z2g1a5xox1a6wlu1a7vie1a8u3q1a9s6d1aapo71abmom1acjfh1adg6s1aed8i1afas11ag8wc1ah7iu1ai6fq1aj5c61ak3xg1al2021alzhw1amwic1ant961aoq0h1apn261aqklq1ariq01ashcf1atg981auf5m1avdqt1awbtg1ax9be1ay6by1az32v1azzu71b0wvw1b1uff1b2sjq1b3r661b4q311b5ozg1b6nko1b7lnc1b8j591b9g5t1bacwp1bb9nz1bc6pl1bd4911be2db1bf0zs1bfzwp1bgyt51bhxef1bivh21bjsyy1bkpzg1blmqc1bmjhm1bngj91boe2p1bpc6y1bqath1br9qg1bs8mx1bt7861bu5ar1bv2sl1bvzt3';
  let JQ = null;
  const jqTable = () => {
    if (JQ) return JQ;
    JQ = new Float64Array(JQ_RAW.length / 6);
    for (let i = 0; i < JQ.length; i++) JQ[i] = 2415020.5 + parseInt(JQ_RAW.substr(i * 6, 6), 36) / 1440;
    return JQ;
  };
  const jqIdx = i => mod(JQ_L0 + 30 * i - 315, 360) / 30;   // 표의 i번째 절 → 월 번호(0 = 寅월·입춘)
  // 그 순간(UT 율리우스일)의 절기 달 번호: 표 범위 안이면 표로, 밖이면 공식으로
  function monthIdxAtJd(jd) {
    const t = jqTable();
    if (jd >= t[0] && jd < t[t.length - 1] + 31) {
      let lo = 0, hi = t.length - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (t[mid] <= jd) lo = mid; else hi = mid - 1; }
      return jqIdx(lo);
    }
    return Math.floor(mod(sunLongitude(jd) - 315, 360) / 30);
  }
  // jd1~jd2 사이에 절(월이 바뀌는 순간)이 있으면 그 순간과 이름
  function jieBetween(jd1, jd2) {
    const t = jqTable();
    for (let i = 0; i < t.length; i++) if (t[i] >= jd1 && t[i] <= jd2) { const k = jqIdx(i); return { jd: t[i], name: JIEQI[k], ipchun: k === 0 }; }
    return null;
  }
  // 균시차(분) = 진태양시 − 평균태양시 (Meeus 28장 공식, 오차 수 초)
  function equationOfTime(jd) {
    const T = (jd - 2451545.0) / 36525, r = Math.PI / 180;
    const eps = (23.439291 - 0.0130042 * T) * r, yv = Math.tan(eps / 2) ** 2;
    const L = (280.46646 + 36000.76983 * T) * r, M = (357.52911 + 35999.05029 * T) * r, e = 0.016708634 - 0.000042037 * T;
    const E = yv * Math.sin(2 * L) - 2 * e * Math.sin(M) + 4 * e * yv * Math.sin(M) * Math.cos(2 * L) - 0.5 * yv * yv * Math.sin(4 * L) - 1.25 * e * e * Math.sin(2 * M);
    return E / r * 4;
  }
  // 한국 시계 기준(표준시·서머타임)의 UTC 시차(시간) — IANA 시간대 자료(Asia/Seoul)의 전환 순간과 똑같이
  // [전환 순간(UTC, 1900-01-01부터 분), 그 뒤 시차]. 1908.4.1 UTC+8:30 · 1912 UTC+9 · 1954.3.21~1961.8.10 UTC+8:30
  // 서머타임: 1948~1951 · 1955~1960 · 1987~1988 (예: 1987.5.10 02:00 → 03:00, 1987.10.11 03:00 → 02:00)
  const TZ_TR = [['1908-03-31 15:32', 8.5], ['1911-12-31 15:30', 9], ['1948-05-31 15:00', 10], ['1948-09-12 14:00', 9], ['1949-04-02 15:00', 10], ['1949-09-10 14:00', 9],
    ['1950-03-31 15:00', 10], ['1950-09-09 14:00', 9], ['1951-05-05 15:00', 10], ['1951-09-08 14:00', 9], ['1954-03-20 15:00', 8.5],
    ['1955-05-04 15:30', 9.5], ['1955-09-08 14:30', 8.5], ['1956-05-19 15:30', 9.5], ['1956-09-29 14:30', 8.5], ['1957-05-04 15:30', 9.5], ['1957-09-21 14:30', 8.5],
    ['1958-05-03 15:30', 9.5], ['1958-09-20 14:30', 8.5], ['1959-05-02 15:30', 9.5], ['1959-09-19 14:30', 8.5], ['1960-04-30 15:30', 9.5], ['1960-09-17 14:30', 8.5],
    ['1961-08-09 15:30', 9], ['1987-05-09 17:00', 10], ['1987-10-10 17:00', 9], ['1988-05-07 17:00', 10], ['1988-10-08 17:00', 9]]
    .map(([t, o]) => { const [y, m, d, h, mi] = t.split(/[- :]/).map(Number); return [(jdn(y, m, d) - 2415021) * 1440 + h * 60 + mi, o]; });
  const BASE_OFF = { 8.5: 0, 9: 0, 9.5: 1, 10: 1 };   // 서머타임 여부(+1)
  function koreaOffset(y, m, d, hh, mi) {
    const W = (jdn(y, m, d) - 2415021) * 1440 + (hh === undefined || hh === null || hh === '' ? 12 : +hh) * 60 + (+mi || 0);   // 그 지역 시계 시각(분)
    const per = [[-Infinity, 8.5], ...TZ_TR], hit = [];
    for (let i = 0; i < per.length; i++) { const o = per[i][1], u = W - o * 60, a = per[i][0], b = i + 1 < per.length ? per[i + 1][0] : Infinity; if (u >= a && u < b) hit.push(o); }
    let off, extra = '';
    if (hit.length) off = hit[0];                       // 두 개면 시계가 되돌아간 날의 겹친 한 시간: 앞의 시각(서머타임)으로
    else { for (let i = per.length - 1; i > 0; i--) if (W - per[i - 1][1] * 60 >= per[i][0]) { off = per[i][1]; break; } extra = '서머타임이 시작되며 건너뛴 시각이라 서머타임으로 계산'; }   // 시계가 건너뛴 시각: 바뀐 뒤 시차로
    if (hit.length > 1) extra = '서머타임이 끝나며 같은 시각이 두 번 있었던 때라 앞의 시각(서머타임)으로 계산';
    const notes = [];
    if (off - BASE_OFF[off] === 8.5) notes.push('당시 표준시(UTC+8:30) 적용');
    if (BASE_OFF[off]) notes.push('서머타임(−1시간) 적용');
    if (extra) notes.push(extra);
    return { off, note: notes.join(' · ') };
  }
  // 그날 정오(한국 시각)의 절기 달 번호: 0 = 寅월(입춘~경칩)
  const monthIdxAt = (y, m, d) => monthIdxAtJd(jdn(y, m, d) - 0.5 + 3 / 24);

  // ---------- 음력 ----------
  function toLunar(y, m, d) {
    if (!KLC) return null;
    const c = new KLC(); if (!c.setSolarDate(y, m, d)) return null;
    const l = c.getLunarCalendar(); return { y: l.year, m: l.month, d: l.day, leap: !!l.intercalation };
  }
  function toSolar(y, m, d, leap) {
    if (!KLC) return null;
    const c = new KLC(); if (!c.setLunarDate(y, m, d, !!leap)) return null;
    const s = c.getSolarCalendar(); return { y: s.year, m: s.month, d: s.day };
  }

  // ---------- 사주팔자 (가치작명소와 같은 계산) ----------
  // opts: {y,m,d (양력), hour, minute (null=시간 모름), correct: 경도 보정(기본 켬)}
  function saju(opts) {
    const { y, m, d } = opts;
    const known = opts.hour !== null && opts.hour !== undefined && opts.hour !== '';
    const hh = known ? +opts.hour : 12, mi = known ? +(opts.minute || 0) : 0;
    const tz = koreaOffset(y, m, d, hh, mi);
    const jd = jdn(y, m, d) - 0.5 + (hh - tz.off) / 24 + mi / 1440;
    const monthIdx = monthIdxAtJd(jd);
    let yy = y;
    if (m <= 2 && monthIdx >= 10) yy = y - 1;                 // 입춘 전이면 전년도
    const yearGZ = mod(yy - 4, 60);
    const yS = yearGZ % 10, yB = yearGZ % 12;
    const mS = mod((yS % 5) * 2 + 2 + monthIdx, 10), mB = (monthIdx + 2) % 12;
    // 진태양시 보정: 시계 시각 − (표준 자오선 − 출생지 경도) × 4분 (경도를 모르면 127.5°, 서울 부근)
    const geoLon = opts.lon || 127.5;
    let tmin = hh * 60 + mi - (opts.correct === false ? (tz.off - 9) * 60 : Math.round((tz.off * 15 - geoLon) * 4));
    let dayShift = 0;
    if (tmin < 0) { tmin += 1440; dayShift = -1; }
    if (known && tmin >= 23 * 60) dayShift += 1;
    const dayGZ = mod(jdn(y, m, d) + dayShift + 49, 60);
    const dS = dayGZ % 10, dB = dayGZ % 12;
    const pillars = [{ label: '연주', s: yS, b: yB }, { label: '월주', s: mS, b: mB }, { label: '일주', s: dS, b: dB }];
    if (known) { const hB = Math.floor((tmin + 60) / 120) % 12; pillars.push({ label: '시주', s: mod((dS % 5) * 2 + hB, 10), b: hB }); }
    const count = { 木:0, 火:0, 土:0, 金:0, 水:0 };
    pillars.forEach((p, i) => { count[STEM_EL[p.s]] += 1; count[BRANCH_EL[p.b]] += (i === 1 ? 2 : 1); });
    const raw = { 木:0, 火:0, 土:0, 金:0, 水:0 };
    pillars.forEach(p => { raw[STEM_EL[p.s]]++; raw[BRANCH_EL[p.b]]++; });
    // 일간 강약(억부) → 용신
    const me = STEM_EL[dS], mother = ELS.find(e => GEN[e] === me);
    const total = Object.values(count).reduce((a, b) => a + b, 0) - 1;
    const strong = count[me] - 1 + count[mother] >= total / 2;
    const child = GEN[me], wealth = CTRL[me], officer = ELS.find(e => CTRL[e] === me);
    const yong = strong ? [child, wealth, officer].sort((a, b) => count[a] - count[b]) : [mother, me].sort((a, b) => count[a] - count[b]);
    const missing = ELS.filter(e => raw[e] === 0);
    const need = []; [yong[0], yong[1], ...missing].forEach(e => { if (e && !need.includes(e)) need.push(e); });
    const max = Math.max(...ELS.map(e => count[e]));
    const avoid = ELS.filter(e => count[e] === max && max >= 3 && !need.includes(e));
    return {
      hourKnown: known, sajuYear: yy, tzNote: known ? tz.note : '',
      pillars: pillars.map(p => ({ ...p, stem: STEMS[p.s], branch: BRANCHES[p.b], ko: STEMS_KO[p.s] + BRANCHES_KO[p.b], sEl: STEM_EL[p.s], bEl: BRANCH_EL[p.b] })),
      animal: ANIMALS[yB], yB, dS, dB, dayMaster: { stem: STEMS[dS], ko: STEMS_KO[dS], el: me },
      count, raw, strong, need, avoid, mB, tmin: known ? tmin : null,
    };
  }

  // ---------- 지지 관계 ----------
  const isChung = (a, b) => mod(a - b, 12) === 6;                       // 충: 정반대 자리
  const YUKHAP = [[0,1],[2,11],[3,10],[4,9],[5,8],[6,7]];                 // 육합: 子丑 寅亥 卯戌 辰酉 巳申 午未
  const isHap = (a, b) => YUKHAP.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const isSamhap = (a, b) => a !== b && mod(a - b, 4) === 0;             // 삼합: 申子辰 · 寅午戌 · 巳酉丑 · 亥卯未

  // ---------- 손없는날 · 손(太白) 방향 ----------
  // 음력 날짜 끝자리 1·2 동, 3·4 남, 5·6 서, 7·8 북, 9·0 없음(손없는날)
  const SON = ['없음', '동', '동', '남', '남', '서', '서', '북', '북', '없음'];   // 끝자리 0~9
  const sonDir = lunarDay => SON[lunarDay % 10];
  // 이사 방향 8가지: 대각선(북동 등)은 걸치는 두 방향을 모두 살핌 (유파마다 보는 법이 달라 보수적으로)
  const DIR8 = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
  const dirParts = d => !d ? [] : d.length === 1 ? [d] : [d[0], d[1]];

  // ---------- 건제12신 (建除十二神) ----------
  // 그날 일지가 절기 달의 월지와 같으면 建, 그다음부터 除·滿·平·定·執·破·危·成·收·開·閉
  // 전통 가결: 建滿平收黑, 除危定執黃, 成開皆可用, 閉破不相當
  const GEONJE = ['建','除','滿','平','定','執','破','危','成','收','開','閉'];
  const GEONJE_KO = { 建:'건', 除:'제', 滿:'만', 平:'평', 定:'정', 執:'집', 破:'파', 危:'위', 成:'성', 收:'수', 開:'개', 閉:'폐' };
  const GEONJE_MEAN = { 建:'세우는 날', 除:'묵은 것을 털어 내는 날', 滿:'가득 차는 날', 平:'평평한 날', 定:'정하는 날', 執:'붙잡는 날', 破:'깨지는 날', 危:'위태로운 날', 成:'이루는 날', 收:'거두는 날', 開:'여는 날', 閉:'닫는 날' };
  const GJ_GOOD = new Set(['除','危','定','執','成','開']), GJ_BAD = new Set(['破','閉']);

  // ---------- 황도·흑도 (黃道 · 黑道) ----------
  // 청룡이 시작하는 일지: 寅申월 子 · 卯酉월 寅 · 辰戌월 辰 · 巳亥월 午 · 子午월 申 · 丑未월 戌
  const HD = ['청룡','명당','천형','주작','금궤','천덕','백호','옥당','천뢰','현무','사명','구진'];
  const HD_GOOD = new Set(['청룡','명당','금궤','천덕','옥당','사명']);
  const hwangdo = (monthB, dayB) => HD[mod(dayB - mod(monthB - 2, 6) * 2, 12)];

  // ---------- 생기복덕 (生氣福德, 남녀본명생기법) ----------
  // 팔괘 효(아래·가운데·위, 1=양): 乾☰ 兌☱ 離☲ 震☳ 巽☴ 坎☵ 艮☶ 坤☷
  const GUA = { 乾:[1,1,1], 兌:[1,1,0], 離:[1,0,1], 震:[1,0,0], 巽:[0,1,1], 坎:[0,1,0], 艮:[0,0,1], 坤:[0,0,0] };
  const GUA_KO = { 乾:'건', 兌:'태', 離:'리', 震:'진', 巽:'손', 坎:'감', 艮:'간', 坤:'곤' };
  // 괘에 속한 일지
  const GUA_BR = { 乾:[10,11], 坎:[0], 艮:[1,2], 震:[3], 巽:[4,5], 離:[6], 坤:[7,8], 兌:[9] };
  // 나이(세는나이)로 본명 괘 정하기: 남자는 離에서 순행(離坤兌乾坎艮震巽), 여자는 坎에서 역행(坎乾兌坤離巽震艮)
  // 1세는 8세와 같은 괘(남 離·여 坎)로 봄 — 남자 1·8·16·24…세가 같은 생기일이라는 조견표와 일치
  const RING_M = ['離','坤','兌','乾','坎','艮','震','巽'], RING_F = ['坎','乾','兌','坤','離','巽','震','艮'];
  // 일상생기 이중천의 삼하절체 사중유혼 오상화해 육중복덕 칠하절명 팔중귀혼
  const SG_STEPS = [[2,'생기'],[1,'천의'],[0,'절체'],[1,'유혼'],[2,'화해'],[1,'복덕'],[0,'절명'],[1,'귀혼']];
  const SG_GRADE = { 생기:2, 천의:2, 복덕:2, 절체:1, 유혼:1, 귀혼:1, 화해:0, 절명:0 };
  const SG_MEAN = { 생기:'기운이 살아나는 날(대길)', 천의:'하늘이 돕는 날(대길)', 복덕:'복과 덕이 드는 날(대길)', 절체:'무난한 날(평)', 유혼:'무난한 날(평)', 귀혼:'무난한 날(평)', 화해:'화를 부르는 날(흉)', 절명:'기운이 끊기는 날(흉)' };
  function bonGua(age, gender) {
    const ring = gender === 'F' ? RING_F : RING_M;
    return ring[age <= 1 ? 0 : age % 8];
  }
  function saenggiTable(age, gender) {   // 일지(0~11) → 생기복덕 이름
    let cur = GUA[bonGua(age, gender)].slice(); const out = {};
    SG_STEPS.forEach(([line, name]) => {
      cur[line] = 1 - cur[line];
      const g = Object.keys(GUA).find(k => GUA[k].every((v, i) => v === cur[i]));
      GUA_BR[g].forEach(b => (out[b] = name));
    });
    return out;
  }

  // ---------- 대장군방 · 삼살방 (그해 연지 기준, 이사 방향 참고) ----------
  const DAEJANG = ['서','서','북','북','북','동','동','동','남','남','남','서'];   // 亥子丑 서 · 寅卯辰 북 · 巳午未 동 · 申酉戌 남
  const SAMSAL = ['남','동','북','서','남','동','북','서','남','동','북','서'];     // 申子辰 남 · 寅午戌 북 · 巳酉丑 동 · 亥卯未 서

  // ---------- 공휴일 (법정 공휴일, 대체공휴일·임시공휴일 제외) ----------
  const holCache = {};
  function holidays(y) {
    if (holCache[y]) return holCache[y];
    const H = {};
    const add = (m, d, n) => { if (m) H[`${m}-${d}`] = n; };
    [[1,1,'신정'],[3,1,'삼일절'],[5,5,'어린이날'],[6,6,'현충일'],[8,15,'광복절'],[10,3,'개천절'],[10,9,'한글날'],[12,25,'성탄절']].forEach(h => add(...h));
    const lun = (lm, ld, n, off = 0) => { const s = toSolar(y, lm, ld, false); if (!s) return; const t = fromJdn(jdn(s.y, s.m, s.d) + off); if (t.y === y) add(t.m, t.d, n); };
    lun(1, 1, '설날'); lun(1, 1, '설 연휴', -1); lun(1, 1, '설 연휴', 1);
    // 다음 해 설 전날이 올해 12월 말일 수 있음
    const ns = toSolar(y + 1, 1, 1, false); if (ns) { const t = fromJdn(jdn(ns.y, ns.m, ns.d) - 1); if (t.y === y) add(t.m, t.d, '설 연휴'); }
    lun(4, 8, '부처님오신날'); lun(8, 15, '추석'); lun(8, 15, '추석 연휴', -1); lun(8, 15, '추석 연휴', 1);
    return (holCache[y] = H);
  }

  // ---------- 하루 정보 ----------
  function dayInfo(y, m, d) {
    const J = jdn(y, m, d), gz = mod(J + 49, 60), dS = gz % 10, dB = gz % 12;
    const mi = monthIdxAt(y, m, d), monthB = (mi + 2) % 12;
    const prevMi = monthIdxAt(...Object.values(fromJdn(J - 1)));
    const yy = (m <= 2 && mi >= 10) ? y - 1 : y, yearB = mod(yy - 4, 12);
    const lunar = toLunar(y, m, d);
    const son = lunar ? sonDir(lunar.d) : null;
    const gj = GEONJE[mod(dB - monthB, 12)];
    const hd = hwangdo(monthB, dB);
    const wd = mod(J + 1, 7);   // 0=일요일
    const hol = holidays(y)[`${m}-${d}`] || '';
    return {
      y, m, d, J, key: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      dS, dB, gz: STEMS[dS] + BRANCHES[dB], gzKo: STEMS_KO[dS] + BRANCHES_KO[dB], sEl: STEM_EL[dS], bEl: BRANCH_EL[dB],
      monthB, jieqi: JIEQI[mi], jieqiStart: mi !== prevMi ? JIEQI[mi] : '', yearB, yearAnimal: ANIMALS[yearB],
      lunar, son, sonEmpty: son === '없음', geonje: gj, hwangdo: hd, hdGood: HD_GOOD.has(hd),
      wd, week: WEEK[wd], weekend: wd === 0 || wd === 6, holiday: hol,
    };
  }

  // ---------- 사람 준비 ----------
  // p: {name, gender 'M'|'F', y,m,d (양력), hour, minute}
  function person(p) {
    const sj = saju(p);
    const lunarBirth = toLunar(p.y, p.m, p.d);
    return { ...p, sj, lunarYear: lunarBirth ? lunarBirth.y : p.y };
  }
  function ageOn(pp, info) {   // 세는나이: 그날의 음력 해 − 태어난 음력 해 + 1
    const ly = info.lunar ? info.lunar.y : info.y;
    return ly - pp.lunarYear + 1;
  }

  // ---------- 점수 ----------
  // purpose: 'move' 이사 · 'wed' 결혼 · 'open' 개업
  const PURPOSE = {
    move: { ko: '이사', fav: new Set(['除','定','成','開']), favWhy: '묵은 것을 털고(除)·자리를 정하고(定)·이루고(成)·여는(開) 날' },
    wed:  { ko: '결혼', fav: new Set(['定','成','開']), favWhy: '정하고(定)·이루고(成)·여는(開) 날' },
    open: { ko: '개업', fav: new Set(['開','成','定','執']), favWhy: '열고(開)·이루고(成)·자리를 정하고(定)·붙잡는(執) 날' },
    contract: { ko: '계약', fav: new Set(['定','執','成']), favWhy: '정하고(定)·붙잡고(執)·이루는(成) 날' },
  };
  const elK = e => `${e}(${EL_KO[e]})`;
  function tenGod(me, other) {   // 일간 오행 기준 관계
    if (other === me) return '비겁';
    if (GEN[me] === other) return '식상';
    if (CTRL[me] === other) return '재성';
    if (CTRL[other] === me) return '관성';
    return '인성';
  }

  // people: person() 결과 배열 (첫 사람 = 대표), opt: {dir: '동'|'서'|'남'|'북'|''}
  function scoreDay(purpose, people, info, opt = {}) {
    const P = PURPOSE[purpose];
    const parts = [], warns = [], tags = [];
    let hard = false, hardWhy = '';
    const name = (pp, i) => pp.name || (i === 0 ? '본인' : `${i + 1}번째 분`);

    // ① 생기복덕 30
    const sg = people.map((pp, i) => { const age = ageOn(pp, info), t = saenggiTable(age, pp.gender), nm = t[info.dB]; return { who: name(pp, i), age, nm, g: SG_GRADE[nm] }; });
    const sgPt = Math.round(sg.reduce((a, x) => a + [0, 0.5, 1][x.g], 0) / sg.length * 30 * 10) / 10;
    parts.push({ k: '생기복덕', max: 30, pt: sgPt, why: sg.map(x => `${x.who}(${x.age}세): ${x.nm}일 — ${SG_MEAN[x.nm]}`).join(' · ') });
    sg.filter(x => x.g === 0).forEach(x => { warns.push(`${x.who}에게 ${x.nm}일(흉)`); });
    if (sg.every(x => x.g === 2)) tags.push(people.length > 1 ? '모두 생기복덕 대길' : '생기복덕 대길');

    // ② 일진과 내 사주(띠·일주) 20
    let jjSum = 0; const jjWhy = [];
    people.forEach((pp, i) => {
      const who = name(pp, i), myD = pp.sj.dB, myY = pp.sj.yB;
      let v, w;
      if (isChung(info.dB, myD)) { v = 0; w = `일주(${BRANCHES_KO[myD]})와 충 — 내 중심 기운과 부딪힘`; warns.push(`${who}의 일주와 충(${info.gzKo}일)`); hard = true; hardWhy = hardWhy || `${who}의 일주와 충`; }
      else if (isChung(info.dB, myY)) { v = 0.25; w = `${ANIMALS[myY]}띠와 충(일진 ${BRANCHES_KO[info.dB]})`; warns.push(`${who}의 ${ANIMALS[myY]}띠와 충`); }
      else if (isHap(info.dB, myD) || isHap(info.dB, myY)) { v = 1; w = `${isHap(info.dB, myD) ? '일주' : '띠'}와 육합 — 잘 어울리는 날`; }
      else if (isSamhap(info.dB, myD) || isSamhap(info.dB, myY)) { v = 0.9; w = `${isSamhap(info.dB, myD) ? '일주' : '띠'}와 삼합 — 힘을 모아 주는 날`; }
      else { v = 0.7; w = '부딪힘 없음'; }
      jjSum += v; jjWhy.push(`${who}: ${w}`);
    });
    parts.push({ k: '일진과 내 사주', max: 20, pt: Math.round(jjSum / people.length * 20 * 10) / 10, why: jjWhy.join(' · ') });

    // ③ 용신(필요한 기운) 10
    let ysSum = 0; const ysWhy = [];
    people.forEach((pp, i) => {
      const nd = pp.sj.need, av = pp.sj.avoid;
      let v = 0.3; const hit = [];
      [[info.sEl, 0.6, 0.4], [info.bEl, 0.4, 0.3]].forEach(([e, a, b]) => {
        if (nd[0] === e) { v += a; hit.push(`${elK(e)} 가장 필요한 기운`); }
        else if (nd[1] === e) { v += b; hit.push(`${elK(e)} 필요한 기운`); }
        else if (av.includes(e)) { v -= 0.3; hit.push(`${elK(e)} 이미 많은 기운`); }
      });
      v = Math.max(0, Math.min(1, v)); ysSum += v;
      ysWhy.push(`${name(pp, i)}: ${hit.length ? [...new Set(hit)].join(', ') : '중립'}`);
    });
    parts.push({ k: '필요한 기운(용신)', max: 10, pt: Math.round(ysSum / people.length * 10 * 10) / 10, why: `이날 기운 ${elK(info.sEl)}·${elK(info.bEl)} → ${ysWhy.join(' · ')}` });

    // ④ 황도 15
    parts.push({ k: '황도·흑도', max: 15, pt: info.hdGood ? 15 : 0, why: `${info.hwangdo} — ${info.hdGood ? '황도일(모든 일에 길)' : '흑도일(큰일은 피하는 날)'}` });
    if (info.hdGood) tags.push(`황도 ${info.hwangdo}`);

    // ⑤ 건제12신 15
    const gj = info.geonje;
    let gjPt;
    if (GJ_BAD.has(gj)) { gjPt = 0; warns.push(`${gj}(${GEONJE_KO[gj]})일 — ${GEONJE_MEAN[gj]}`); if (gj === '破') { hard = true; hardWhy = hardWhy || '破일(깨지는 날)'; } }
    else if (P.fav.has(gj)) { gjPt = 15; tags.push(`${gj}일`); }
    else if (GJ_GOOD.has(gj)) gjPt = 10;
    else gjPt = 5;
    parts.push({ k: '건제12신', max: 15, pt: gjPt, why: `${gj}(${GEONJE_KO[gj]})일 — ${GEONJE_MEAN[gj]}${P.fav.has(gj) ? ` · ${P.ko}에 특히 좋은 ${P.favWhy}` : GJ_BAD.has(gj) ? ' · 큰일은 피하는 날' : ''}` });

    // ⑥ 목적별 10
    let pp10 = 0, why10 = '';
    if (purpose === 'move') {
      const dir = DIR8.includes(opt.dir) ? opt.dir : '', comps = dirParts(dir);
      const where = dir ? `새집(${dir}쪽)` : '';
      if (!info.lunar) { pp10 = 4; why10 = '음력을 계산할 수 없는 날짜(2050년 이후)'; }
      else if (info.sonEmpty) { pp10 = 10; why10 = `음력 ${info.lunar.d}일 손없는날 — 손이 어느 방향에도 없어요`; tags.push('손없는날'); }
      else if (dir && comps.includes(info.son)) {
        pp10 = 0; hard = true;
        why10 = comps.length > 1 ? `이날 손은 ${info.son}쪽에 있어요 — ${where}은 ${comps.join('·')} 두 방향에 걸쳐 있어 손과 겹쳐요` : `이날 손은 ${info.son}쪽에 있어요 — ${where}과 겹쳐요`;
        warns.push(`손이 이사 방향 쪽(${info.son}쪽)에 있음`); hardWhy = hardWhy || `손이 이사 방향 쪽(${info.son}쪽)에 있는 날`;
      }
      else if (dir) { pp10 = 8; why10 = `이날 손은 ${info.son}쪽에 있어요 — ${where}과 겹치지 않아요`; }
      else { pp10 = 4; why10 = `이날 손은 ${info.son}쪽에 있어요 · 이사 방향을 고르면 새집과 겹치는지 봐 드려요`; }
    } else if (purpose === 'wed') {
      const bad = sg.filter(x => x.g === 0).length + people.filter(pp => isChung(info.dB, pp.sj.dB) || isChung(info.dB, pp.sj.yB)).length;
      pp10 = bad === 0 ? 10 : bad === 1 ? 4 : 0;
      why10 = people.length > 1 ? (bad === 0 ? '두 사람 모두 흉한 기운이 없는 날' : `두 사람 중 걸리는 점 ${bad}개`) : (bad === 0 ? '흉한 기운이 없는 날 · 배우자 정보를 넣으면 두 사람을 함께 봐요' : '걸리는 점이 있는 날');
      if (info.jieqiStart && ['입춘','입하','입추','입동'].includes(info.jieqiStart)) { pp10 = 0; why10 = `${info.jieqiStart} 당일(사립일) — 혼례를 피하는 전통이 있는 날`; warns.push(`${info.jieqiStart} 당일(사립일)`); }
    } else if (purpose === 'contract') {
      // 계약: 대표 일간 기준 그날 천간의 십성 — 문서·도장을 뜻하는 인성을 가장 높게 봄
      const me = people[0].sj.dayMaster.el, tg = tenGod(me, info.sEl);
      const T = { 인성: [10, '문서·도장을 뜻하는 인성의 기운'], 재성: [8, '재물을 뜻하는 재성의 기운'], 관성: [6, '약속·책임을 뜻하는 관성의 기운'], 식상: [5, '표현을 뜻하는 식상의 기운'], 비겁: [3, '경쟁을 뜻하는 비겁의 기운'] }[tg];
      pp10 = T[0]; why10 = `계약하는 분의 일간 ${elK(me)} 기준, 이날 천간은 ${T[1]}`;
      if (tg === '인성') tags.push('문서의 기운');
    } else {
      const me = people[0].sj.dayMaster.el, tg = tenGod(me, info.sEl);
      const T = { 재성: [10, '재물을 뜻하는 재성의 기운'], 식상: [8, '성과·표현을 뜻하는 식상의 기운'], 인성: [6, '도움을 뜻하는 인성의 기운'], 비겁: [4, '경쟁을 뜻하는 비겁의 기운'], 관성: [3, '부담을 뜻하는 관성의 기운'] }[tg];
      pp10 = T[0]; why10 = `대표 일간 ${elK(me)} 기준, 이날 천간은 ${T[1]}`;
      if (tg === '재성') tags.push('재물의 기운');
      if (info.dS === 0) { pp10 = Math.max(0, pp10 - 4); why10 += ' · 甲일: 개업을 꺼리는 유파가 있음(甲不開倉)'; }
    }
    parts.push({ k: `${P.ko} 맞춤`, max: 10, pt: pp10, why: why10 });

    let total = Math.round(parts.reduce((a, x) => a + x.pt, 0) * 10) / 10;
    if (hard) total = Math.min(total, 49);   // 일주 충·破日·손 방향 이사는 점수와 상관없이 '피할 날'
    const grade = hard ? '피할 날' : total >= 80 ? '대길' : total >= 68 ? '길' : total >= 55 ? '보통' : '아쉬움';
    if (purpose === 'move' && !info.sonEmpty && total >= 68) tags.push('손없는날보다 덜 붐빌 수 있음');
    return { total, grade, parts, warns, tags, sg, hardWhy };
  }

  // 기간 안의 모든 날을 점수 매겨 돌려줌 (정렬은 화면에서)
  function scan(purpose, people, from, to, opt = {}) {
    const out = [];
    for (let J = jdn(from.y, from.m, from.d), E = jdn(to.y, to.m, to.d); J <= E; J++) {
      const t = fromJdn(J), info = dayInfo(t.y, t.m, t.d);
      out.push({ info, ...scoreDay(purpose, people, info, opt) });
    }
    return out;
  }
  function yearDirs(y, m, d) {   // 그날이 속한 해(입춘 기준)의 대장군방·삼살방
    const info = dayInfo(y, m, d);
    return { yearB: info.yearB, animal: info.yearAnimal, daejang: DAEJANG[info.yearB], samsal: SAMSAL[info.yearB] };
  }

  root.Taegil = { STEMS, STEMS_KO, BRANCHES, BRANCHES_KO, ANIMALS, ELS, EL_KO, GEONJE, GEONJE_KO, GEONJE_MEAN, HD, HD_GOOD, SG_MEAN, GUA_KO, PURPOSE,
    jdn, fromJdn, sunLongitude, monthIdxAtJd, jieBetween, equationOfTime, koreaOffset, JIEQI, isChung, isHap, isSamhap, GEN, CTRL, toLunar, toSolar, saju, dayInfo, person, ageOn, bonGua, saenggiTable, scoreDay, scan, yearDirs, holidays,
    sonDir, hwangdo, DIR8, dirParts };
})(typeof window !== 'undefined' ? window : globalThis);
