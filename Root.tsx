import {curves} from '@remotion/effects/curves';
import {BasicCaptions} from './basic-captions.element';
import {Ferrofluid} from './ferrofluid.element';
import {MapFlyover} from './map-flyover.element';
import {NewsBrief, newsBriefMetadata} from './NewsBrief';
import {CardNews} from './CardNews';
import {ProductPromo} from './ProductPromo';
import {SerumPromo} from './SerumPromo';
import {MapStory} from './MapStory';
import {GangnamFlight} from './GangnamFlight';
import {GangnamSkyFlight} from './GangnamSkyFlight';
import {DataChart} from './DataChart';
import {ReelsCaption} from './ReelsCaption';
import {WeatherVideo} from './WeatherVideo';
import {calculateWeather} from './weather-data';
import mapStoryRoute from './map-story.route.json';
import {loadFont as loadAbrilFatface} from '@remotion/google-fonts/AbrilFatface';
import {Audio} from '@remotion/media';
import React from 'react';
import {
 AbsoluteFill,
 Composition,
 staticFile,
 useCurrentFrame,
 Sequence,
 Interactive,
 Solid,
 Marker,
 HtmlInCanvas,
} from 'remotion';
loadAbrilFatface('normal', {
 weights: ['400'],
 subsets: ['latin']
});

const words=['신림동에 눈이 내려요.','외출 전, 미끄러운 길을 조심하세요.'];
// 글자 모양 안에만 액체 금속이 보이도록 잘라낸다. 음성은 30프레임에 시작한다.
const TITLE_FROM=107;
function MetalTitle({text}){
 const letters={x:360,y:89,textAnchor:'middle'};
 return <div style={{position:'relative'}}>
 <span style={{visibility:'hidden'}}>{text}</span>
 <svg width={720} height={120} style={{position:'absolute',left:0,top:0,overflow:'visible'}}>
 <defs>
 <clipPath id="metal-title"><text {...letters}>{text}</text></clipPath>
 <linearGradient id="metal-base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f4f8ff"/><stop offset="1" stopColor="#9fb4d2"/></linearGradient>
 </defs>
 <text {...letters} fill="url(#metal-base)">{text}</text>
 </svg>
 <div style={{position:'absolute',left:0,top:0,width:720,height:120,overflow:'hidden',clipPath:'url(#metal-title)',filter:'brightness(1.3) contrast(1.3)'}}>
 <Ferrofluid
  from={TITLE_FROM}
  audioSrc={staticFile('voice.mp3')}
  audioOffsetInSeconds={(TITLE_FROM-30)/30}
  playAudio={false}
  width={720}
  height={720}
  color="#dfe9f7"
  shineColor="#eaf3ff"
  shineX={-0.2}
  shineY={0.5}
  shineZ={1}
  shineIntensity={5}
  shineSize={0.9}
  envMapIntensity={2}
  intensity={3}
  pattern={5}
  roughness={0.12}
  iridescence={0.35}
  style={{
   position: 'absolute',
   left: 0,
   top: -300
  }}
 />
 </div>
 </div>
}
function Forecast({answer=false}){
 const f=useCurrentFrame(), t=f/30;
 const caption=t>=1.22&&t<3.1?words[0]:t>=3.64&&t<6.49?words[1]:'';
 return <AbsoluteFill
  style={{
   background: 'linear-gradient(#122859,#487bc1 61%,#cde6ff)',
   color: '#f35c5c',
   fontFamily: 'Abril Fatface',
   textAlign: 'center'
  }}
 >
 <div style={{marginTop:100,fontSize:27,letterSpacing:4,color:'#bbdbff'}}>서울  /  신림동</div>
 <div style={{marginTop:20,fontSize:76,fontWeight:900,letterSpacing:-4}}>{t<3.55?'오늘은 눈':answer?'빙판길 주의':<MetalTitle text="빙판길 주의" />}</div>
 <div style={{fontSize:28,color:'#d2edff',marginTop:16}}>{t<3.55?'하얗게 물드는 거리':'천천히 걸어가세요'}</div>
 <svg viewBox="0 0 720 1280" style={{position:'absolute',inset:0}}>
 <circle cx="518" cy="460" r="84" fill="#fff1bd"/>
 <path d="M0 650L165 490L390 710L530 596L720 742V1280H0Z" fill="#628dc9"/>
 <path d="M0 747Q250 600 720 800V1280H0" fill="#e4f1ff"/>
 {Array.from({length:16},(_,i)=><g transform={'translate('+((i*171)%750)+' '+(665+i*14)+') scale('+(0.48+i*.036)+')'} key={i}>
 <path d="M-6 0V-60H6V0" fill="#1a3560"/><path d="M0-180L-69-32H69Z" fill="#183c65"/><path d="M0-186L-42-98L-6-117L20-98L43-98Z" fill="white"/></g>)}
 <path d="M0 880Q300 790 720 920V1280H0" fill="#f8fbff"/>
 {Array.from({length:125},(_,i)=><circle key={i} cx={(i*173)%720+Math.sin(i+f/36)*16} cy={(i*251+f*(1+i%4))%940} r={1+i%5} fill="white" opacity=".76"/>)}</svg>
 <div style={{position:'absolute',bottom:78,width:'100%',fontSize:22,color:'#395789'}}>날씨 릴스 실습용 가상 예보</div>
 <Sequence from={30} name="내레이션">{answer?<Audio src={staticFile('voice.mp3')} />:<CaptionedAudio />}</Sequence>
 {answer&&caption&&<div style={{position:'absolute',bottom:215,width:'100%',fontSize:34,fontWeight:700}}><span style={{background:'#112849',padding:'16px 23px',borderRadius:12}}>{caption}</span></div>}
 </AbsoluteFill>
}
const Practice = () => {
 return (
  <>
   <AbsoluteFill>
    <Forecast />
   </AbsoluteFill>
   <Marker from={231} />
  </>
 );
};
const Answer = () => {
 return (
  <>
   <Sequence name="날씨" durationInFrames={238}>
    <Forecast answer />
   </Sequence>
   <Sequence
    name="MapFlyover"
    from={240}
    durationInFrames={240}
    premountFor={60}
    hidden
   >
    <FlyoverVideo />
   </Sequence>
   <Solid
    width={1280}
    height={1280}
    color="gray"
    style={{
     position: 'absolute',
     scale: 0.199,
     translate: '-511.1px -193.1px',
     rotate: '0.7deg'
    }}
   />
  </>
 );
};
export const FlyoverVideo = () => {
 return (
  <AbsoluteFill>
   <MapFlyover
    origin={[129.0756, 35.1796]}
    originLabel="부산"
    destination={[126.978, 37.5665]}
    destinationLabel="서울"
    lineWidth={14}
   />
  </AbsoluteFill>
 );
};
export const Root=()=><>
 <Composition
  id="Practice"
  component={Practice}
  durationInFrames={240}
  fps={30}
  width={720}
  height={1280}
 />
 <Composition
  id="Answer"
  component={Answer}
  durationInFrames={480}
  fps={30}
  width={720}
  height={1280}
 />
 <Composition
  id="CaptionedAudio"
  component={CaptionedAudio}
  durationInFrames={182}
  fps={30}
  width={720}
  height={1280}
 />
 <Composition
  id="MapFlyover"
  component={FlyoverVideo}
  durationInFrames={240}
  fps={30}
  width={720}
  height={1280}
 />
 <Composition
  id="NewsBrief"
  component={NewsBrief}
  calculateMetadata={newsBriefMetadata}
  durationInFrames={720}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   title: '뉴스 브리핑',
   periodLabel: '12월 1~20일 수출 집계',
   headline: 'AI 반도체 수출',
   headlineAccent: '역대 최대',
   sub: '12월 1~20일 87억 달러 · 전년 대비 +21%',
   stats: [
    {value: 87, unit: '억 달러', label: 'AI 반도체 수출액'},
    {value: 21, prefix: '+', unit: '%', label: '전년 대비 증가율'},
    {value: 20, unit: '일', label: '12월 집계 기간'},
   ],
   points: ['20일 동안 87억 달러 수출', '전년보다 21% 증가', '수출액 역대 최대 기록'],
   growthPercent: 21,
   sources: ['산업통상자원부', '관세청'],
   captions: [
    {start: 0.15, end: 2.43, text: '뉴스 브리핑입니다'},
    {start: 2.7, end: 6.9, text: 'AI 반도체 수출이 역대 최대를 기록했습니다'},
    {start: 8.15, end: 10.85, text: '20일 동안 87억 달러'},
    {start: 10.85, end: 13.95, text: '전년보다 21% 늘었습니다'},
    {start: 14.3, end: 19.21, text: '전년을 100으로 보면 올해는 121입니다'},
    {start: 20.05, end: 23.9, text: '출처는 산업통상자원부와 관세청입니다'},
   ],
   voice: 'news-voice-sohee.mp3',
   summaryVoice: 'news-voice-ryan-summary.mp3',
   speaker: 'both',
  }}
 />
 <Composition
  id="CardNews"
  component={CardNews}
  durationInFrames={450}
  fps={30}
  width={1080}
  height={1080}
  defaultProps={{
   slides: [
    {kind: 'cover', title: '하루 20분\n공부법', sub: '짧게, 매일 이어가는 4가지 방법'},
    {kind: 'desk', title: '자리부터 정하기', bullets: ['매일 같은 자리에 앉기', '책상에는 책만 두기']},
    {kind: 'timer', title: '20분만 집중하기', bullets: ['타이머 20분 맞추기', '휴대폰은 다른 방에 두기']},
    {kind: 'note', title: '한 줄로 남기기', bullets: ['배운 것을 한 줄로 쓰기', '다음 날 먼저 다시 읽기']},
    {kind: 'calendar', title: '매일 이어가기', bullets: ['끝나면 달력에 표시하기', '30일이면 모두 10시간']},
    {kind: 'cta', title: '저장 · 공유', sub: '오늘 20분부터 시작하세요'},
   ],
  }}
 />
 <Composition
  id="ProductPromo"
  component={SerumPromo}
  durationInFrames={1314}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   photo: '안티에이징 샘플 병.png',
   brand: '셀라딥 CELLADEEP',
   name: ['안티에이징', '리커버리', '엑소좀 세럼'],
   ingredientTitle: '한 병에 담은 4가지 성분',
   ingredients: [
    {icon: 'exosome', label: '엑소좀', note: 'EXOSOME'},
    {icon: 'dna', label: 'PDRN', note: '폴리데옥시리보뉴클레오타이드'},
    {icon: 'cell', label: 'EGF', note: '상피세포성장인자'},
    {icon: 'gold', label: '골드', note: 'GOLD'},
   ],
   chartTitle: '안티에이징 4주 전후 비교',
   compare: [
    {icon: 'moisture', label: '피부 보습', before: 55.31, after: 70.05},
    {icon: 'elastic', label: '피부 탄력', before: 67.9, after: 78.79},
   ],
   changes: [
    {icon: 'density', label: '피부 치밀도', change: 22.45},
    {icon: 'wrinkle', label: '눈가 주름', change: -4.41},
    {icon: 'lifting', label: '리프팅', change: 2.2},
   ],
   source: '2024년 8월 인체적용시험(한국피부임상연구센터) · 한국인 여성, 평균 51.9세 · 4주 사용 · 개인차가 있을 수 있음',
   modelTitle: '함께 쓰는 안티에이징',
   models: [
    {file: '화장품 모델 50대.png', caption: '50대 여성'},
    {file: '화장품 모델 남자 .png', caption: '20대 남성'},
    {file: '화장품 모델 여성 20대 .png', caption: '20대 여성'},
   ],
   likes: {count: 1000, source: '', asOf: ''},
   reels: {
    video: 'reels-promo.mp4',
    title: '짧은 영상으로\n먼저 만나보세요',
    text: '성분부터 할인 소식까지\n한 화면에 담았어요',
    caption: '한 병에 담은 4가지 성분',
   },
   siteUrl: 'www.celladeep.example',
   siteIntro: '제품 소개 홈페이지에서 자세히 보세요',
   listPrice: 29000,
   discount: 30,
   salePrice: 20300,
   cta: '지금 주문하기',
   captions: [
    {start: 0.5, end: 3.55, text: '금빛 방울이 모여 하나의 세럼으로'},
    {start: 3.9, end: 6.75, text: '셀라딥 엑소좀 세럼을 소개합니다'},
    {start: 6.9, end: 9.95, text: '네 가지 성분을 한 병에 담았어요'},
    {start: 10.95, end: 14, text: '4주 사용 후 보습과 탄력이 높아졌고'},
    {start: 14.05, end: 16.45, text: '눈가 주름은 줄었어요'},
    {start: 16.9, end: 20.4, text: '20대부터 50대까지, 여성도 남성도'},
    {start: 20.5, end: 22.2, text: '함께 쓰는 세럼이에요'},
    {start: 22.35, end: 25.3, text: '{할인율}% 할인된 {판매가}원'},
    {start: 25.45, end: 28, text: '마음에 들면 좋아요를 눌러 주세요'},
    {start: 28.05, end: 29.8, text: '숫자는 가상 예시예요'},
    {start: 29.95, end: 32.54, text: '할인 가격으로 만나보세요'},
    {start: 32.95, end: 35.84, text: '짧은 영상으로도 만나보세요'},
    {start: 36.05, end: 39.2, text: '성분부터 할인 소식까지 담았어요'},
    {start: 39.4, end: 41.6, text: '자세한 내용은 홈페이지에서'},
    {start: 41.7, end: 43.7, text: '셀라딥 엑소좀 세럼'},
   ],
   voice: 'promo-voice-light.mp3',
  }}
 />
 <Composition
  id="ProductPromo-1"
  component={ProductPromo}
  durationInFrames={450}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   name: ['데일리', '수분 크림'],
   points: ['24시간 보습', '민감성 테스트 완료', '식물 유래 성분'],
   listPrice: 29000,
   discount: 30,
   salePrice: 20300,
   cta: '지금 주문하기'
  }}
 />
 <Composition
  id="DataChart"
  component={DataChart}
  durationInFrames={480}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   unit: '명',
   bars: [{
    label: '1월',
    value: 13,
   }, {
    label: '2월',
    value: 48,
   }, {
    label: '3월',
    value: 41,
   }, {
    label: '4월',
    value: 76,
   }, {
    label: '5월',
    value: 92,
   }],
   highlightIndex: 4,
  }}
 />
 <Composition
  id="ReelsCaption"
  component={ReelsCaption}
  durationInFrames={450}
  fps={30}
  width={1080}
  height={1920}
  defaultProps={{
   hookTop: '왜 이 영상,',
   hookAccent: '3초',
   hookRest: '면',
   hookBottom: '끝?',
   solo: [
    {text: '오늘의', start: 3, end: 4.4},
    {text: '핵심은', start: 4.4, end: 5.8},
    {text: '자막입니다', start: 5.8, end: 7.6},
   ],
   line: [
    {text: '오늘의', start: 7.9, end: 9},
    {text: '핵심은', start: 9, end: 10.1},
    {text: '자막입니다', start: 10.1, end: 13},
   ],
   cta: '저장 · 팔로우',
  }}
 />
 <Composition
  id="MapStory"
  component={MapStory}
  durationInFrames={540}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   mapFile: 'map.png',
   mapCredit: '© OpenFreeMap © OpenMapTiles · Data © OpenStreetMap contributors',
   startLabel: '강남역',
   endLabel: '한강공원',
   midLabel: '중간 지점',
   distanceKm: 4.2,
   duration: '도보 52분',
   route: mapStoryRoute,
  }}
 />
 <Composition
  id="MapStory-1"
  component={GangnamFlight}
  durationInFrames={540}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   startLabel: '강남역',
   endLabel: '한강공원',
   midLabel: '중간 지점',
   distanceKm: 4.2,
   duration: '도보 52분',
   showStations: true
  }}
 />
 <Composition
  id="MapStory-2-https-threejs-org"
  component={GangnamSkyFlight}
  durationInFrames={540}
  fps={30}
  width={1920}
  height={1080}
  defaultProps={{
   startLabel: '강남역',
   endLabel: '한강공원',
   midLabel: '중간 지점',
   distanceKm: 4.2,
   duration: '도보 52분',
   showStations: true,
   hour: 9,
   cloudAmount: 0.3,
   showWindows: true,
  }}
 />
 <Composition
  id="WeatherVideo"
  component={WeatherVideo}
  calculateMetadata={calculateWeather}
  durationInFrames={450}
  fps={30}
  width={1080}
  height={1920}
  defaultProps={{
   '지역이름': '',
   '날씨이름': {
    '맑음': '맑음',
    '구름 조금': '구름 조금',
    '구름 많음': '구름 많음',
    '흐림': '흐림',
    '이슬비': '이슬비',
    '약한 비': '약한 비',
    '비': '비',
    '강한 비': '강한 비',
    '소나기': '소나기',
    '어는 비': '어는 비',
    '약한 눈': '약한 눈',
    '눈': '눈',
    '많은 눈': '많은 눈',
    '진눈깨비': '진눈깨비',
    '천둥번개': '천둥번개',
    '안개': '안개',
    '먼지 많음': '먼지 많음',
   },
   lat: null,
   lon: null,
  }}
 />
</>;

const CaptionedAudioInner = () => {
 return (
  <>
   <Audio src={staticFile('voice.mp3')} />
   <BasicCaptions width={660} combineTokensWithinMilliseconds={1500}
    captions={[
     {
      text: '신림동에 눈이 내려요.',
      startMs: 220,
      endMs: 2100,
      timestampMs: 1160,
      confidence: null,
      pageBreakAfter: false,
     },
     {
      text: ' 외출 전',
      startMs: 2640,
      endMs: 3420,
      timestampMs: 3030,
      confidence: null,
     },
     {
      text: ' 미끄러운 길을 조심하세요.',
      startMs: 3660,
      endMs: 5490,
      timestampMs: 4575,
      confidence: null,
     },
    ]}
   />
   <Sequence
    name="Answer"
    width={720}
    height={1280}
    durationInFrames={480}
    style={{position: 'absolute'}}
    hidden
   >
    <Answer />
   </Sequence>
  </>
 );
};

export const CaptionedAudio = Interactive.create({
 Component: CaptionedAudioInner,
 layout: 'absolute-fill',
});
