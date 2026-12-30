import { Audio } from '@remotion/media';
import React from 'react';
import {
	AbsoluteFill,
	Easing,
	Img,
	Sequence,
	interpolate,
	interpolateColors,
	spring,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';
import {LikeCounter, type LikeCounterProps} from './like-counter';
import {OrbitLockOpening} from './orbit-lock-opening';
import {PolaroidPictures} from './polaroid-pictures.element';
import {PromoCaptions, type PromoCaption} from './promo-captions';
import {ReelsFeedScene} from './reels-feed-scene';
import {SiteGuideCard} from './site-guide-card';
import {ProductDiscountCallout} from './product-discount-callout.element';

type IconName =
	| 'exosome'
	| 'dna'
	| 'cell'
	| 'gold'
	| 'moisture'
	| 'elastic'
	| 'density'
	| 'wrinkle'
	| 'lifting';

export type SerumPromoProps = {
	readonly photo: string;
	readonly brand: string;
	readonly name: readonly string[];
	readonly ingredientTitle: string;
	readonly ingredients: readonly {
		readonly icon: IconName;
		readonly label: string;
		readonly note: string;
	}[];
	readonly chartTitle: string;
	/** 사용 전과 후의 측정값(%)이 모두 있는 항목 */
	readonly compare: readonly {
		readonly icon: IconName;
		readonly label: string;
		readonly before: number;
		readonly after: number;
	}[];
	/** 변화율(%)만 있는 항목 */
	readonly changes: readonly {
		readonly icon: IconName;
		readonly label: string;
		readonly change: number;
	}[];
	readonly source: string;
	readonly modelTitle: string;
	/** 사진은 적힌 순서대로 한 장씩 나타난다 */
	readonly models: readonly {readonly file: string; readonly caption: string}[];
	/** 출처와 집계일을 모두 적어야 "가상 예시" 대신 출처가 표시된다 */
	readonly likes: LikeCounterProps;
	/** 릴스 화면. video는 public 폴더에 있는 영상 파일 이름 */
	readonly reels: {readonly video: string; readonly title: string; readonly text: string; readonly caption: string};
	/** 확인된 공식 주소로 바꾸면 "사이트 시안" 표시가 사라진다 */
	readonly siteUrl: string;
	readonly siteIntro: string;
	readonly listPrice: number;
	readonly discount: number;
	readonly salePrice: number;
	readonly cta: string;
	/** 화면 아래 자막. {정가} {할인율} {판매가}는 위의 가격으로 바뀐다 */
	readonly captions: readonly PromoCaption[];
	/** 내레이션 파일 이름. 비우면 기본 음성을 쓴다 */
	readonly voice?: string;
};

const CREAM = '#FBF6EC';
const SAND = '#EADFCB';
const INK = '#2A1710';
const MUTED = '#6E5A4A';
const AMBER = '#A4510F';
const BEFORE = '#8F8170';
const GOLD = '#E2B867';
const DARK = '#2B140A';
const FONT = '"Noto Sans KR", "Malgun Gothic", sans-serif';
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const won = (n: number) => n.toLocaleString('ko-KR');

// 오프닝이 끝나고 본편이 시작되는 시각(초)
const OPENING = 3.8;
// 본편 안에서 장면이 바뀌는 시각(초)
const CUT = {ingredients: 3, chart: 7, models: 13, price: 18.5, likes: 21.5, cta: 26, reels: 29, site: 35.5} as const;

// 100×100 칸에 선으로 그린 화장품 아이콘
const ICONS: Record<IconName, React.ReactNode> = {
	exosome: (
		<>
			<circle cx={50} cy={50} r={33} />
			<circle cx={50} cy={50} r={33} strokeDasharray="1 11" strokeWidth={11} />
			<circle cx={41} cy={43} r={8} />
			<circle cx={60} cy={56} r={6} />
			<path d="M40 64H46M58 38H63" />
		</>
	),
	dna: (
		<>
			<path d="M32 12C32 38 68 38 68 62C68 76 58 82 50 88" />
			<path d="M68 12C68 38 32 38 32 62C32 76 42 82 50 88" />
			<path d="M34 20H66M39 29H61M39 47H61M33 56H67M34 67H66" strokeWidth={4} />
		</>
	),
	cell: (
		<>
			<path d="M50 14L81 32V68L50 86L19 68V32Z" />
			<circle cx={50} cy={50} r={13} />
			<path d="M50 14V37M81 68L61 57M19 68L39 57" strokeWidth={4} />
		</>
	),
	gold: (
		<>
			<path d="M46 16C48 40 54 46 78 48C54 50 48 56 46 82C44 56 38 50 14 48C38 46 44 40 46 16Z" />
			<path d="M78 14C79 23 81 25 90 26C81 27 79 29 78 38C77 29 75 27 66 26C75 25 77 23 78 14Z" />
			<path d="M76 66V80M69 73H83" strokeWidth={5} />
		</>
	),
	moisture: (
		<>
			<path d="M50 12C50 12 24 43 24 60A26 26 0 0 0 76 60C76 43 50 12 50 12Z" />
			<path d="M37 61A13 13 0 0 0 50 74" strokeWidth={5} />
		</>
	),
	elastic: (
		<>
			<path d="M14 74C30 74 30 42 50 42C70 42 70 74 86 74" />
			<path d="M50 32V12M41 20L50 11L59 20" />
			<path d="M14 87H86" strokeWidth={5} />
		</>
	),
	density: (
		<>
			<path d="M14 24C26 16 38 32 50 24C62 16 74 32 86 24" />
			<path d="M14 82H86" />
			{[30, 50, 70].map((x) => (
				<circle key={x} cx={x} cy={45} r={6} />
			))}
			{[20, 40, 60, 80].map((x) => (
				<circle key={x} cx={x} cy={64} r={6} />
			))}
		</>
	),
	wrinkle: (
		<>
			<path d="M10 50C22 32 34 25 46 25C58 25 68 34 76 50C68 62 58 70 46 70C34 70 22 64 10 50Z" />
			<circle cx={45} cy={48} r={10} />
			<path d="M82 36L92 30M85 49H95M82 62L92 68" strokeWidth={5} />
		</>
	),
	lifting: (
		<>
			<path d="M26 18C20 46 28 74 50 86C72 74 80 46 74 18" />
			<path d="M38 66V42M30 50L38 41L46 50M62 66V42M54 50L62 41L70 50" strokeWidth={6} />
		</>
	),
};

const Icon: React.FC<{
	readonly name: IconName;
	readonly size: number;
	readonly color: string;
}> = ({name, size, color}) => (
	<svg width={size} height={size} viewBox="0 0 100 100" style={{flexShrink: 0}}>
		<g fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round">
			{ICONS[name]}
		</g>
	</svg>
);

const Badge: React.FC<{readonly name: IconName; readonly size: number}> = ({name, size}) => (
	<div
		style={{
			width: size,
			height: size,
			flexShrink: 0,
			borderRadius: '50%',
			display: 'flex',
			alignItems: 'center',
			justifyContent: 'center',
			background: 'linear-gradient(145deg, #F6DFA9, #D9A94F)',
			boxShadow: '0 10px 26px rgba(120,72,14,.24)',
		}}
	>
		<Icon name={name} size={size * 0.68} color={INK} />
	</div>
);

const useEnter = (delaySec: number, durationSec = 0.6) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	return spring({
		frame: frame - Math.round(delaySec * fps),
		fps,
		config: {damping: 200},
		durationInFrames: Math.round(durationSec * fps),
	});
};

const Enter: React.FC<{
	readonly delay: number;
	readonly style?: React.CSSProperties;
	readonly children: React.ReactNode;
}> = ({delay, style, children}) => {
	const p = useEnter(delay);
	return <div style={{...style, opacity: p, translate: `0 ${(1 - p) * 34}px`}}>{children}</div>;
};

const Scene: React.FC<{
	readonly left: number;
	readonly width: number;
	readonly fadeOut?: boolean;
	readonly children: React.ReactNode;
}> = ({left, width, fadeOut = true, children}) => {
	const frame = useCurrentFrame();
	const {durationInFrames: d} = useVideoConfig();
	return (
		<div
			style={{
				position: 'absolute',
				left,
				width,
				top: 0,
				// 아래쪽은 자막 자리
				bottom: 110,
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'center',
				alignItems: 'flex-start',
				opacity: fadeOut ? interpolate(frame, [d - 8, d - 1], [1, 0], CLAMP) : 1,
			}}
		>
			{children}
		</div>
	);
};

// 배경과 병 사진은 장면이 바뀌어도 이어진다
const Stage: React.FC<{readonly photo: string}> = ({photo}) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const t = frame / fps;
	const ease = {...CLAMP, easing: Easing.inOut(Easing.cubic)};
	const times = [CUT.ingredients, CUT.chart, CUT.models, CUT.price, CUT.cta, CUT.reels, CUT.site].flatMap((c) => [c - 0.25, c + 0.5]);
	const x = interpolate(t, times, [1430, 470, 470, 1620, 1620, 2480, 2480, 1500, 1500, 1430, 1430, 2480, 2480, 1430], ease);
	const size = interpolate(t, times, [1, 1, 1, 0.66, 0.66, 0.66, 0.66, 0.92, 0.92, 1, 1, 1, 1, 1], ease);
	const dark = interpolate(
		t,
		[CUT.price - 0.2, CUT.price + 0.4, CUT.cta - 0.2, CUT.cta + 0.4],
		[0, 1, 1, 0],
		ease,
	);
	const pop = spring({frame, fps, config: {damping: 200}, durationInFrames: 24});
	const zoom = interpolate(frame, [0, durationInFrames], [1.02, 1.14]);
	// 유리병 위를 지나가는 빛
	const shine = interpolate(t % 4.5, [0.6, 1.9], [-60, 160], CLAMP);
	return (
		<AbsoluteFill
			style={{
				background: `radial-gradient(circle at ${x}px 480px, ${interpolateColors(dark, [0, 1], ['#FFFFFF', '#6B3713'])}, ${interpolateColors(dark, [0, 1], [CREAM, DARK])} 48%, ${interpolateColors(dark, [0, 1], [SAND, '#1B0B05'])})`,
			}}
		>
			{Array.from({length: 16}, (_, i) => {
				const seed = (i * 0.618) % 1;
				const rise = (t * (0.03 + seed * 0.03) + i * 0.137) % 1;
				return (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: ((i * 397) % 1880) + Math.sin(t + i) * 14,
							top: 1100 - rise * 1200,
							width: 8 + seed * 14,
							height: 8 + seed * 14,
							borderRadius: '50%',
							background: 'radial-gradient(circle at 35% 30%, #FFF3D2, #D9A94F)',
							opacity: 0.5 * Math.sin(rise * Math.PI),
						}}
					/>
				);
			})}
			<div
				style={{
					position: 'absolute',
					left: x - 350,
					top: 75,
					width: 700,
					height: 930,
					borderRadius: '350px 350px 36px 36px',
					overflow: 'hidden',
					scale: size * interpolate(pop, [0, 1], [0.94, 1]),
					boxShadow: '0 0 0 3px #E2B867, 0 0 0 16px rgba(226,184,103,.22), 0 40px 80px rgba(60,30,8,.28)',
				}}
			>
				<Img
					src={staticFile(photo)}
					style={{
						width: '100%',
						height: '100%',
						objectFit: 'cover',
						objectPosition: '50% 60%',
						scale: zoom,
						transformOrigin: '50% 60%',
					}}
				/>
				<div
					style={{
						position: 'absolute',
						inset: 0,
						background: `linear-gradient(112deg, transparent ${shine - 16}%, rgba(255,250,232,.42) ${shine}%, transparent ${shine + 16}%)`,
					}}
				/>
			</div>
		</AbsoluteFill>
	);
};

const Hook: React.FC<SerumPromoProps> = ({brand, name}) => (
	<Scene left={140} width={900}>
		<Enter delay={0} style={{fontSize: 56, fontWeight: 700, color: AMBER, letterSpacing: 2}}>
			{brand}
		</Enter>
		{name.map((line, i) => (
			<Enter
				key={line}
				delay={0.12 + i * 0.16}
				style={{fontSize: 158, fontWeight: 900, lineHeight: 1.2, letterSpacing: -7, whiteSpace: 'nowrap'}}
			>
				{line}
			</Enter>
		))}
	</Scene>
);

const Ingredients: React.FC<SerumPromoProps> = ({ingredientTitle, ingredients}) => (
	<Scene left={960} width={860}>
		<Enter delay={0.3} style={{fontSize: 84, fontWeight: 900, letterSpacing: -3, marginBottom: 56}}>
			{ingredientTitle}
		</Enter>
		<div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '60px 40px', width: '100%'}}>
			{ingredients.map((item, i) => (
				<Enter
					key={item.label}
					delay={0.55 + i * 0.35}
					style={{display: 'flex', flexDirection: 'column', gap: 18, alignItems: 'flex-start'}}
				>
					<Badge name={item.icon} size={150} />
					<div>
						<div style={{fontSize: 64, fontWeight: 900, lineHeight: 1.2, letterSpacing: -2}}>{item.label}</div>
						<div style={{fontSize: 34, fontWeight: 500, color: MUTED}}>{item.note}</div>
					</div>
				</Enter>
			))}
		</div>
	</Scene>
);

const PLOT = 410;
const Bar: React.FC<{
	readonly value: number;
	readonly color: string;
	readonly delay: number;
	readonly label: string;
	readonly strong?: boolean;
}> = ({value, color, delay, label, strong}) => {
	const p = useEnter(delay, 0.9);
	return (
		<div style={{width: 172, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
			<div style={{height: PLOT, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center'}}>
				<div
					style={{
						fontSize: strong ? 44 : 36,
						fontWeight: strong ? 900 : 700,
						color: strong ? INK : MUTED,
						fontVariantNumeric: 'tabular-nums',
						whiteSpace: 'nowrap',
						opacity: p,
					}}
				>
					{(value * p).toFixed(2)}%
				</div>
				{/* 0%에서 시작하고 두 항목이 같은 눈금을 쓴다 */}
				<div
					style={{
						width: 116,
						height: (value / 100) * (PLOT + 60) * p,
						borderRadius: '8px 8px 0 0',
						backgroundColor: color,
					}}
				/>
			</div>
			<div
				style={{
					width: '100%',
					borderTop: `3px solid ${BEFORE}`,
					paddingTop: 10,
					textAlign: 'center',
					fontSize: 30,
					fontWeight: strong ? 700 : 500,
					color: strong ? INK : MUTED,
				}}
			>
				{label}
			</div>
		</div>
	);
};

const Chart: React.FC<SerumPromoProps> = ({chartTitle, compare, changes, source}) => (
	<Scene left={100} width={1240}>
		<Enter delay={0.25} style={{fontSize: 78, fontWeight: 900, letterSpacing: -3}}>
			{chartTitle}
		</Enter>
		<div style={{display: 'flex', gap: 44, marginTop: 34, alignItems: 'stretch', width: '100%'}}>
			{compare.map((item, i) => {
				const rate = (item.after / item.before - 1) * 100;
				return (
					<div key={item.label}>
						<Enter delay={0.45 + i * 0.5}>
							<div style={{display: 'flex', alignItems: 'center', gap: 14, fontSize: 40, fontWeight: 900}}>
								<Icon name={item.icon} size={52} color={AMBER} />
								{item.label}
							</div>
							<div style={{fontSize: 54, fontWeight: 900, lineHeight: 1.25, fontVariantNumeric: 'tabular-nums'}}>
								{rate > 0 ? '+' : '−'}
								{Math.abs(rate).toFixed(2)}%
							</div>
						</Enter>
						<div style={{display: 'flex'}}>
							<Bar value={item.before} color={BEFORE} delay={0.6 + i * 0.5} label="사용 전" />
							<Bar value={item.after} color={AMBER} delay={0.9 + i * 0.5} label="4주 후" strong />
						</div>
					</div>
				);
			})}
			<div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 20}}>
				{changes.map((item, i) => (
					<Enter
						key={item.label}
						delay={1.9 + i * 0.3}
						style={{
							flex: 1,
							display: 'flex',
							alignItems: 'center',
							gap: 20,
							padding: '0 24px',
							borderRadius: 28,
							backgroundColor: 'rgba(255,255,255,.8)',
							boxShadow: '0 8px 24px rgba(120,72,14,.12)',
						}}
					>
						<Badge name={item.icon} size={104} />
						<div>
							<div style={{fontSize: 34, fontWeight: 700, color: MUTED, whiteSpace: 'nowrap'}}>{item.label}</div>
							<div style={{fontSize: 54, fontWeight: 900, lineHeight: 1.15, letterSpacing: -2, whiteSpace: 'nowrap'}}>
								{item.change > 0 ? '+' : '−'}
								{Math.abs(item.change).toFixed(2)}%
							</div>
						</div>
					</Enter>
				))}
			</div>
		</div>
		<Enter delay={0.6} style={{marginTop: 28, fontSize: 25, fontWeight: 500, lineHeight: 1.45, color: MUTED}}>
			{source}
		</Enter>
	</Scene>
);

const Price: React.FC<SerumPromoProps> = ({listPrice, salePrice}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const ease = {...CLAMP, easing: Easing.out(Easing.cubic)};
	const strike = interpolate(frame, [0.8 * fps, 1.1 * fps], [0, 1], ease);
	const sale = interpolate(frame, [1 * fps, 1.6 * fps], [listPrice, salePrice], ease);
	const show = useEnter(0.95, 0.4);
	return (
		<Scene left={130} width={1000}>
			{/* 할인율 말풍선이 놓이는 자리 */}
			<div style={{height: 310}} />
			<Enter
				delay={0.4}
				style={{position: 'relative', marginTop: 36, color: '#E9D8C4', fontSize: 80, fontWeight: 700, lineHeight: 1.2}}
			>
				{won(listPrice)}원
				<div
					style={{
						position: 'absolute',
						left: -10,
						top: '54%',
						height: 8,
						width: `calc((100% + 20px) * ${strike})`,
						backgroundColor: GOLD,
					}}
				/>
			</Enter>
			<div
				style={{
					color: '#FFFFFF',
					fontSize: 260,
					fontWeight: 900,
					lineHeight: 1.15,
					letterSpacing: -11,
					whiteSpace: 'nowrap',
					fontVariantNumeric: 'tabular-nums',
					opacity: show,
				}}
			>
				{won(Math.round(sale / 10) * 10)}
				<span style={{fontSize: 136, letterSpacing: 0, marginLeft: 18}}>원</span>
			</div>
		</Scene>
	);
};

const Order: React.FC<SerumPromoProps> = ({brand, name, discount, salePrice, cta}) => {
	const frame = useCurrentFrame();
	const wave = Math.sin(((frame % 24) / 24) * Math.PI * 2);
	return (
		<Scene left={140} width={900}>
			<Enter delay={0.25} style={{fontSize: 52, fontWeight: 700, color: AMBER}}>
				{brand}
			</Enter>
			<Enter delay={0.32} style={{fontSize: 112, fontWeight: 900, letterSpacing: -5, lineHeight: 1.22}}>
				{name.map((line) => (
					<div key={line} style={{whiteSpace: 'nowrap'}}>
						{line}
					</div>
				))}
			</Enter>
			<Enter delay={0.42} style={{marginTop: 18, fontSize: 80, fontWeight: 900, letterSpacing: -2}}>
				<span style={{color: AMBER, marginRight: 26}}>{discount}%</span>
				{won(salePrice)}원
			</Enter>
			<Enter delay={0.55} style={{marginTop: 56}}>
				<div
					style={{
						display: 'flex',
						alignItems: 'center',
						gap: 30,
						padding: '32px 68px 36px',
						borderRadius: 999,
						backgroundColor: DARK,
						color: '#FFE9BD',
						fontSize: 68,
						fontWeight: 900,
						lineHeight: 1.2,
						whiteSpace: 'nowrap',
						scale: 1 + 0.02 * (1 + wave),
					}}
				>
					{cta}
					<svg width={60} height={60} viewBox="0 0 64 64" style={{translate: `${wave * 6}px 4px`}}>
						<path
							d="M6 32H56M36 12L56 32L36 52"
							fill="none"
							stroke={GOLD}
							strokeWidth={9}
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
					</svg>
				</div>
			</Enter>
		</Scene>
	);
};

// 화면을 꽉 채우는 장면은 조금 줄여서 아래 자막 자리를 비운다
const AboveCaption: React.FC<{readonly children: React.ReactNode}> = ({children}) => (
	<AbsoluteFill style={{scale: 0.91, transformOrigin: '50% 0%'}}>{children}</AbsoluteFill>
);

const Promo: React.FC<SerumPromoProps> = (props) => {
	const {fps, durationInFrames} = useVideoConfig();
	const at = (sec: number) => Math.round(sec * fps);
	return (
		<AbsoluteFill
			style={{
				backgroundColor: CREAM,
				color: INK,
				fontFamily: FONT,
				wordBreak: 'keep-all',
			}}
		>
			<Stage photo={props.photo} />
			<Sequence name="제품 소개" durationInFrames={at(CUT.ingredients)}>
				<Hook {...props} />
			</Sequence>
			<Sequence name="핵심 성분" from={at(CUT.ingredients)} durationInFrames={at(CUT.chart - CUT.ingredients)}>
				<Ingredients {...props} />
			</Sequence>
			<Sequence name="사용 전후 비교 차트" from={at(CUT.chart)} durationInFrames={at(CUT.models - CUT.chart)}>
				<Chart {...props} />
			</Sequence>
			<Sequence name="모델 폴라로이드" from={at(CUT.models)} durationInFrames={at(CUT.price - CUT.models)}>
				<AboveCaption>
					<PolaroidPictures title={props.modelTitle} photos={props.models} />
				</AboveCaption>
			</Sequence>
			<Sequence name="할인 가격" from={at(CUT.price)} durationInFrames={at(CUT.likes - CUT.price)}>
				<Price {...props} />
			</Sequence>
			<Sequence
				name="할인율 말풍선"
				from={at(CUT.price + 0.25)}
				durationInFrames={at(CUT.likes - CUT.price - 0.4)}
			>
				<ProductDiscountCallout discount={props.discount} />
			</Sequence>
			<Sequence name="좋아요 카운트" from={at(CUT.likes)} durationInFrames={at(CUT.cta - CUT.likes)}>
				<LikeCounter {...props.likes} />
			</Sequence>
			<Sequence name="주문 버튼" from={at(CUT.cta)} durationInFrames={at(CUT.reels - CUT.cta)}>
				<Order {...props} />
			</Sequence>
			<Sequence name="릴스 화면" from={at(CUT.reels)} durationInFrames={at(CUT.site - CUT.reels)}>
				<AboveCaption>
					<ReelsFeedScene {...props.reels} brand={props.brand} name={props.name} photo={props.photo} />
				</AboveCaption>
			</Sequence>
			<Sequence name="홈페이지 안내" from={at(CUT.site)} durationInFrames={durationInFrames - at(CUT.site)}>
				<AboveCaption>
				<SiteGuideCard
					siteUrl={props.siteUrl}
					intro={props.siteIntro}
					brand={props.brand}
					name={props.name}
					photo={props.photo}
				>
					{props.ingredients.slice(0, 4).map((item) => (
						<Icon key={item.label} name={item.icon} size={104} color="rgba(43,20,10,.72)" />
					))}
				</SiteGuideCard>
				</AboveCaption>
			</Sequence>
		</AbsoluteFill>
	);
};

export const SerumPromo: React.FC<SerumPromoProps> = (props) => {
	const {fps, durationInFrames} = useVideoConfig();
	const start = Math.round(OPENING * fps);
	return (
		<>
			<AbsoluteFill style={{backgroundColor: DARK, fontFamily: FONT}}>
				<Sequence name="본편" from={start} durationInFrames={durationInFrames - start}>
					<Promo {...props} />
				</Sequence>
				<Sequence name="오프닝" durationInFrames={start + Math.round(0.4 * fps)}>
					<OrbitLockOpening brand={props.brand} name={props.name} />
				</Sequence>
				<PromoCaptions
					captions={props.captions}
					values={{정가: won(props.listPrice), 할인율: String(props.discount), 판매가: won(props.salePrice)}}
				/>
			</AbsoluteFill>
			<Audio name="인준 내레이션" src={staticFile(props.voice ?? 'promo-voice-injoon.mp3')} />
		</>
	);
};
