import { useState } from 'react';
import BackHome from '../components/BackHome';
import { ChevronDown, ChevronUp, Database, ExternalLink, ShieldCheck } from 'lucide-react';
import facts from '../../data/facts.json';
import type { Fact } from '../types';

const FACTS = facts as Record<string, Fact>;
const VERSION = '2026.12.18';
const INTRO =
  '임신부터 7세까지 아기의 개월수나 연령에 따라 필수로 진행해야 하는 지원금 신청, 건강/접종 등 다양한 정보를 꼼꼼하게 챙겨 잊지 않게 안내해드려요';

export default function About() {
  const [openId, setOpenId] = useState<string | null>(null);
  const entries = Object.entries(FACTS);

  return (
    <>
      <header className="appbar">
        <div>
          <BackHome />
          <p className="eyebrow">가치육아</p>
          <h1>정보</h1>
        </div>
        <span className="tiny num">v{VERSION}</span>
      </header>

      <main className="page">
        <section className="card about-intro">
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, letterSpacing: '-0.02em' }}>가치육아</h2>
          <p className="about-lead">{INTRO}</p>
        </section>

        <section className="card mt-4">
          <div className="flex items-center gap-2">
            <Database size={18} color="var(--brand)" />
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>데이터</h2>
          </div>
          <p className="tiny mt-2" style={{ marginBottom: 0 }}>
            버전 {VERSION} · 이벤트 86개 · 출처 {entries.length}건. 모든 카드에 기준일과 공식 링크가 있어요.
          </p>
          <div className="divider" />
          <p className="tiny" style={{ fontWeight: 700, marginBottom: 6 }}>
            최근 변경
          </p>
          <ul className="tiny" style={{ paddingLeft: 18, margin: 0 }}>
            <li>2026.12.18 — 하단 탭에 타임라인·캘린더·정보를 다시 넣어 원래 메뉴를 모두 살렸어요(홈·타임라인·캘린더·길일·작명·가이드·정보). 홈의 ‘가치 패밀리’ 안내 영역은 뺐어요</li>
            <li>2026.12.18 — 아기 작명을 가치작명소 최신판 그대로 채웠어요: 이름 추천·한자 찾기·이름 비교·저장(가족 투표) 4개 탭, 음력·윤달, 항렬자, 이름 분위기·흔한 정도, 부모 사주 함께 고려, 상세 감명. 화면은 기본 라이트로, 다크는 더 밝게 바꾸고 아이폰에서 시각 칸이 넘치던 문제를 고쳤어요</li>
            <li>2026.12.18 — 하단 탭에 길일찾기·아기 작명·육아 가이드를 더했어요(홈·타임라인·캘린더·정보 탭은 그대로). 길일찾기와 작명은 인터넷 없이 기기 안에서 계산하고, 입력한 생년월일은 어디로도 보내지 않아요</li>
            <li>2026.12.18 — 화면 색을 따뜻한 크림·파인그린 톤으로 바꾸고, 앱 아이콘·공유 이미지도 새 톤으로 다시 만들었어요</li>
            <li>2026.12.15 — 전수 점검: 월말(29~31일)에 태어난 아이의 타임라인 개월 묶음, 미숙아의 예정일 전 교정연령 표기(“원래 예정일까지 N일”), 예정일이 지난 아이의 “출생을 기다리는 중” 문구를 바로잡았어요</li>
            <li>2026.12.15 — 임신 주수를 병원·산모수첩과 같은 “33주 1일” 방식으로 보여 줘요 (주가 바뀌는 날 한 주 앞서 보이던 문제 수정)</li>
            <li>2026.12.09 — 지원금 비교·접종/검진 총정리·자주 묻는 질문 안내 페이지를 추가했어요 (검색에서 바로 찾을 수 있게)</li>
            <li>2026.12.01 — 거주 지역 목록을 가나다순으로 정리하고, 새로 등록할 때 서울특별시가 먼저 골라져 있게 했어요</li>
            <li>2026.12.01 — 서비스 개선용 익명 이용 통계를 시작했어요 (방문·기능 사용 횟수만, 아이 정보는 보내지 않아요)</li>
            <li>2026.12.01 — 앱 아이콘·파비콘·공유 미리보기 이미지를 3D 클레이 아기 캐릭터로 새로 만들었어요</li>
            <li>2026.12.01 — 타임라인을 스크롤해도 아이 전환기 칩이 상단에 가리지 않게 고정 위치를 맞췄어요</li>
            <li>2026.12.01 — 설정 생년월일의 ‘년·월·일’ 칸이 휴대폰에서도 잘리지 않게 폭과 화살표를 다듬었어요</li>
            <li>2026.12.01 — 시기 이야기 아래에 ‘이 시기 부모의 역할’: 임신 4~42주·0개월~만 7세 53단계마다 그 시기에 부모가 챙길 일 2~3가지를 짧게 보여 줘요 (엽산·정기검진·태동 확인·이유식·예방접종·놀이·입학 준비)</li>
            <li>2026.12.01 — 홈 동그란 아기 아이콘을 누르면 아이 정보 수정: 이름·예정일·성별·지역·출생 순위를 그 자리에서 고쳐요. 주차·월령별 특성은 바로 아래 시기 카드에서 그대로 열려요</li>
            <li>2026.12.01 — 시기별 3D 클레이 캐릭터 83종: 임신 4~42주·출생 후 아들/딸 0개월~만 7세. 홈 진행률 링과 시기 이야기 상단에 지금 시기 캐릭터가 보여요</li>
            <li>2026.12.01 — 아이 정보에 성별(아직 몰라요·아들·딸) 선택: 고른 성별로 캐릭터가 달라지고, 예전에 등록한 아이는 ‘아직 몰라요’로 그대로 이어져요</li>
            <li>2026.11.30 — 시기별 아기 아이콘: 임신 주차별(씨앗→태아→만삭), 월령·연령별(누움→기어감→걷기→어린이). 시기 카드를 누르면 그 시기 평균 크기·발육 이야기가 열려요</li>
            <li>2026.11.30 — 시기 이야기: 임신 4~42주 평균 크기·발육, 0개월~만 7세 키·몸무게·발달 특징 (아이사랑·2017 성장도표 기준)</li>
            <li>2026.11.30 — 첫째·둘째·셋째까지 여러 아이 등록, 상단 칩으로 한 번에 전환 (아이마다 완료 체크·캘린더 따로)</li>
            <li>2026.11.30 — 카테고리 필터 버튼을 카드 막대와 같은 색으로 (연한 틴트 → 선택 시 채움)</li>
            <li>2026.11.30 — 앱 공유하기 버튼, 카드 시기 라벨(신청 기한·접종 시기), 카테고리 색 막대</li>
            <li>2026.11.30 — 캘린더 상태·카테고리 2중 필터, 상세 출처 영역 간소화</li>
            <li>2026.11.29 — 화면 개편: 홈 요약 상세, 월간 달력, 한 번에 완료, 설정 2탭</li>
            <li>2026.11.29 — 카테고리를 지원금·행정·건강·보육 4개로 정리</li>
            <li>2026.11.29 — 데이터 v1.0 공개: 0~7세 이벤트 86개, 계산 엔진, 캘린더 등록</li>
            <li>2026.11.29 — 지자체 지원금은 남양주시(V18·V19)만 금액 표시, 나머지는 확인 링크</li>
            <li>2026.11.29 — 2027-07-01 개편안은 ‘미확정’으로 표시하고 금액을 강조하지 않음</li>
          </ul>
        </section>

        <section className="card mt-4">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} color="var(--ok)" />
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>개인정보</h2>
          </div>
          <ul className="tiny mt-2" style={{ paddingLeft: 18, margin: 0, lineHeight: '20px' }}>
            <li>아이 이름·생년월일·완료 체크는 이 기기 브라우저(localStorage)에만 저장돼요.</li>
            <li>아이를 여러 명 등록해도 모두 이 기기에만 남고, 아이마다 완료 체크가 따로 기록돼요.</li>
            <li>회원가입·전화번호·공동인증서를 받지 않아요. 서버로 보내는 개인정보가 없어요.</li>
            <li>서비스 개선을 위해 익명 이용 통계(방문 수, 화면·기능 사용 횟수, 들어온 경로, 휴대폰/PC)만 모아요. 아이 이름·생년월일·성별·지역은 보내지 않고, 무작위 번호로 ‘서로 다른 방문자 수’만 셉니다.</li>
            <li>위젯 코드에 담기는 값은 태명과 오늘 할 일 3개뿐이에요. 생년월일은 담기지 않아요.</li>
            <li>브라우저 데이터를 지우면 저장한 정보도 함께 지워져요.</li>
          </ul>
        </section>

        <section className="mt-4">
          <div className="section-title">
            <h2>출처 목록</h2>
            <span className="meta num">{entries.length}건</span>
          </div>
          <div className="card" style={{ padding: '4px 16px' }}>
            {entries.map(([id, f]) => {
              const open = openId === id;
              return (
                <div key={id}>
                  <button
                    type="button"
                    className="row"
                    onClick={() => setOpenId(open ? null : id)}
                    aria-expanded={open}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="title" style={{ fontSize: 14 }}>
                        {f.title}
                      </div>
                      <div className="sub num">
                        {id} · 기준 {f.verifiedAt}
                      </div>
                    </div>
                    {open ? <ChevronUp size={16} color="var(--text-weak)" /> : <ChevronDown size={16} color="var(--text-weak)" />}
                  </button>
                  {open && (
                    <div style={{ padding: '0 2px 14px' }}>
                      <p className="tiny" style={{ margin: '0 0 6px' }}>
                        {f.value}
                        {f.asOf ? ` (${f.asOf} 기준)` : ''}
                      </p>
                      <a className="link tiny" href={f.url} target="_blank" rel="noreferrer">
                        <ExternalLink size={12} style={{ display: 'inline', verticalAlign: -2 }} /> 원문 보기
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="mt-4">
          <div className="section-title">
            <h2>면책</h2>
          </div>
          <p className="tiny" style={{ lineHeight: '20px' }}>
            가치육아는 공개된 공식 자료를 정리해 날짜를 계산해 주는 도구예요. 지원금·기한·접종 일정은 정부 정책과
            기관 안내에 따라 바뀔 수 있어요. 신청 전 반드시 카드의 공식 링크에서 최신 내용을 확인해 주세요. 건강
            정보는 참고용이며, 진단·처방·최종 판단은 의료진과 상담하세요. 이 앱은 의료 조언을 제공하지 않아요.
          </p>
          <p className="tiny mt-3" style={{ color: 'var(--text-weak)' }}>
            문의 채널은 준비 중이에요. 데이터 오류를 발견하면 알려 주세요.
          </p>
        </section>

        <p className="tiny mt-6 text-center" style={{ color: 'var(--text-weak)' }}>
          우리 아이 날짜로, 잊지 않게.
          <br />
          gachi-baby.web.app
          <br />
          서체: 경기도 「경기천년제목체」 (공공누리 제1유형)
        </p>
      </main>
    </>
  );
}
