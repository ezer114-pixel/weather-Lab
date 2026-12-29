import {FlyoverVideo} from './Root';
import React, {useEffect, useState} from 'react';
import {
	continueRender,
	delayRender,
	Easing,
	Interactive,
	interpolate,
	Sequence,
	Solid,
	random,
	spring,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
	CanvasImage,
} from 'remotion';
import {koreanFontField, useKoreanFontChoice} from './korean-fonts';
import type {Kind, WeatherData, WeatherVideoProps} from './weather-data';

type Texts = Readonly<Record<string, string>>;
// 칸을 비우면 이름표 그대로 나온다
const textOf = (texts: Texts, key: string) => texts[key]?.trim() || key;

const FONT = 'WeatherKR';
const NAVY = '#0E2347';
const YELLOW = '#FFD43B';
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const TAU = Math.PI * 2;
// 낮과 밤에 따라 바뀌는 색을 안쪽 요소에 넘긴다
type Vars = React.CSSProperties & Record<`--${string}`, string>;

// 글꼴 파일을 프로젝트에 넣어 두어 어디서 열어도 한글이 같은 모양으로 나온다
const useKoreanFont = () => {
	const [handle] = useState(() => delayRender('한글 글꼴 불러오기'));
	useEffect(() => {
		new FontFace(FONT, `url(${staticFile('NotoSansKR-VF.ttf')})`, {
			weight: '100 900',
		})
			.load()
			.then((f) => document.fonts.add(f))
			.catch((e) => console.error('글꼴을 불러오지 못했습니다', e))
			.finally(() => continueRender(handle));
	}, [handle]);
};

const SKY: Record<Kind, readonly [string, string, string]> = {
	clear: ['#2F8FE8', '#7CC4F7', '#DDF2FF'],
	partly: ['#4A98DD', '#93C9EE', '#E3F1FA'],
	cloudy: ['#7E95AD', '#A9BBCB', '#DCE4EA'],
	rain: ['#4C6C8C', '#7F9DB8', '#BFD0DD'],
	snow: ['#7FA6CB', '#B4CFE6', '#F1F7FC'],
	storm: ['#39445F', '#5E6B8A', '#98A3B8'],
	fog: ['#98A5AC', '#BCC5C8', '#E2E5E3'],
};
const NIGHT = ['#0A1433', '#1D2F63', '#4A5E96'] as const;

const CLOUD =
	'M-150 60C-205 60 -215 -10 -160 -25C-160 -85 -85 -105 -55 -65C-30 -125 70 -120 80 -50C140 -65 180 -10 155 30C145 55 125 60 100 60Z';

const Sky: React.FC<{readonly kind: Kind; readonly night: boolean}> = ({
	kind,
	night,
}) => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const p = frame / durationInFrames;
	const [a, b, c] = night ? NIGHT : SKY[kind];
	const cloudCount = kind === 'clear' ? 3 : kind === 'partly' ? 5 : 8;
	const falling =
		kind === 'rain' || kind === 'storm' ? 90 : kind === 'snow' ? 110 : 0;
	// 번쩍임은 약하게 두 번만
	const flash =
		kind === 'storm'
			? Math.max(
					interpolate(frame, [130, 134, 150], [0, 0.28, 0], CLAMP),
					interpolate(frame, [330, 334, 350], [0, 0.28, 0], CLAMP),
				)
			: 0;
	const layer: Vars = {
		'--sky': `linear-gradient(${a}, ${b} 55%, ${c})`,
	};
	return (
		<div style={layer}>
			<Interactive.Div
				name="하늘"
				style={{
					position: 'absolute',
					left: 0,
					top: 0,
					width: 1080,
					height: 1920,
					background: 'var(--sky)',
				}}
			/>
			{night && (
				<Interactive.Svg
					name="별"
					width={1080}
					height={1920}
					style={{position: 'absolute', left: 0, top: 0}}
				>
					{Array.from({length: 70}, (_, i) => (
							<circle
								key={i}
								cx={random(`sx${i}`) * 1080}
								cy={random(`sy${i}`) * 1300}
								r={1.5 + random(`sr${i}`) * 3}
								fill="#FFFFFF"
								opacity={
									0.55 + 0.35 * Math.sin(TAU * (p * (2 + (i % 3)) + i * 0.17))
								}
							/>
						))}
				</Interactive.Svg>
			)}
			<Interactive.Svg
				name="구름"
				width={1080}
				height={1920}
				style={{position: 'absolute', left: 0, top: 0}}
			>
				{Array.from({length: cloudCount}, (_, i) => {
					// 영상이 끝날 때 처음 자리로 돌아와 반복 재생이 이어진다
					const x =
						((random(`cx${i}`) + p) % 1) * 1900 - 360;
					const y = 170 + ((i * 383) % 1600);
					return (
						<path
							key={i}
							d={CLOUD}
							fill="#FFFFFF"
							opacity={night ? 0.14 : 0.55}
							transform={`translate(${x} ${y}) scale(${1 + random(`cs${i}`) * 1})`}
						/>
					);
				})}
			</Interactive.Svg>
			{kind === 'fog' && (
				<Interactive.Svg
					name="안개"
					width={1080}
					height={1920}
					style={{position: 'absolute', left: 0, top: 0}}
				>
					{Array.from({length: 7}, (_, i) => (
							<rect
								key={i}
								x={-200 + Math.sin(TAU * (p + i * 0.21)) * 120}
								y={260 + i * 235}
								width={1480}
								height={90}
								rx={45}
								fill="#FFFFFF"
								opacity={night ? 0.1 : 0.3}
							/>
						))}
				</Interactive.Svg>
			)}
			{falling > 0 && (
				<Interactive.Svg
					name="비와 눈"
					width={1080}
					height={1920}
					style={{position: 'absolute', left: 0, top: 0}}
				>
					{Array.from({length: falling}, (_, i) => {
						const snow = kind === 'snow';
						const laps = snow ? 2 + (i % 3) : 12 + (i % 5);
						const y = ((random(`fy${i}`) + p * laps) % 1) * 2040 - 60;
						const x =
							random(`fx${i}`) * 1080 +
							(snow ? Math.sin(TAU * (p * 3 + i * 0.3)) * 30 : 0);
						return snow ? (
							<circle
								key={i}
								cx={x}
								cy={y}
								r={5 + random(`fr${i}`) * 9}
								fill="#FFFFFF"
								opacity={0.85}
							/>
						) : (
							<line
								key={i}
								x1={x}
								y1={y}
								x2={x - 7}
								y2={y + 46}
								stroke="#E4F1FC"
								strokeWidth={5}
								strokeLinecap="round"
								opacity={0.6}
							/>
						);
					})}
				</Interactive.Svg>
			)}
			<div
				style={{
					position: 'absolute',
					inset: 0,
					backgroundColor: '#FFFFFF',
					opacity: flash,
				}}
			/>
		</div>
	);
};

const Face: React.FC<{
	readonly y?: number;
	readonly look: number;
	readonly blink: number;
	readonly ink?: string;
	readonly mouth?: 'smile' | 'open';
}> = ({y = 0, look, blink, ink = '#3A2A20', mouth = 'smile'}) => (
	<g transform={`translate(${look * 8} ${y})`}>
		{[-36, 36].map((x) => (
			<g key={x} transform={`translate(${x} 0) scale(1 ${blink})`}>
				<ellipse rx={11} ry={15} fill={ink} />
				<circle cx={4} cy={-6} r={4.5} fill="#FFFFFF" />
			</g>
		))}
		<circle cx={-62} cy={24} r={14} fill="#FF7F8E" opacity={0.55} />
		<circle cx={62} cy={24} r={14} fill="#FF7F8E" opacity={0.55} />
		{mouth === 'smile' ? (
			<path
				d="M-16 20Q0 40 16 20"
				fill="none"
				stroke={ink}
				strokeWidth={7}
				strokeLinecap="round"
			/>
		) : (
			<ellipse cy={30} rx={11} ry={13} fill={ink} />
		)}
	</g>
);

export const Buddy: React.FC<{
	readonly kind: Kind;
	readonly night: boolean;
	readonly look?: number;
}> = ({kind, night, look = 0}) => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const p = frame / durationInFrames;
	const b = frame % 90;
	const blink = b < 6 ? interpolate(b, [0, 3, 6], [1, 0.1, 1]) : 1;
	const wave = Math.sin(TAU * p * 12);
	const face = {look, blink};

	const cloudBody = (fill: string, mouth: 'smile' | 'open' = 'smile') => (
		<g>
			<path
				d={`M-50 58v${34 + wave * 5}M50 58v${34 - wave * 5}`}
				stroke="#4A5A70"
				strokeWidth={12}
				strokeLinecap="round"
			/>
			<path d={CLOUD} fill={fill} transform="translate(5 0)" />
			<Face {...face} y={-12} ink="#33415A" mouth={mouth} />
		</g>
	);
	const sun = (
		<g>
			<g transform={`rotate(${p * 360})`}>
				{Array.from({length: 12}, (_, i) => (
					<rect
						key={i}
						x={-13}
						y={-162}
						width={26}
						height={46}
						rx={13}
						fill="#FF9F1C"
						transform={`rotate(${i * 30})`}
					/>
				))}
			</g>
			<circle r={104} fill="#FFCB2E" />
			<Face {...face} y={-8} />
		</g>
	);
	const moon = (
		<g transform={`rotate(${wave * 3})`}>
			<circle r={112} fill="#FFE9A3" />
			<circle cx={-62} cy={-58} r={15} fill="#F2D27C" />
			<circle cx={54} cy={-74} r={10} fill="#F2D27C" />
			<circle cx={18} cy={82} r={13} fill="#F2D27C" />
			<path d="M-104 -48Q-20 -190 92 -66Z" fill="#6F7FE0" />
			<path
				d="M20 -134Q110 -150 128 -52"
				fill="none"
				stroke="#6F7FE0"
				strokeWidth={34}
				strokeLinecap="round"
			/>
			<circle cx={130} cy={-38} r={20} fill="#FFFFFF" />
			<Face {...face} y={6} />
		</g>
	);

	if (kind === 'clear') return night ? moon : sun;
	if (kind === 'partly')
		return (
			<g>
				<g transform="translate(70 -62) scale(.72)">
					{night ? (
						<circle r={104} fill="#FFE9A3" />
					) : (
						<>
							<g transform={`rotate(${p * 360})`}>
								{Array.from({length: 12}, (_, i) => (
									<rect
										key={i}
										x={-13}
										y={-162}
										width={26}
										height={46}
										rx={13}
										fill="#FF9F1C"
										transform={`rotate(${i * 30})`}
									/>
								))}
							</g>
							<circle r={104} fill="#FFCB2E" />
						</>
					)}
				</g>
				<g transform="translate(0 25)">{cloudBody('#FFFFFF')}</g>
			</g>
		);
	if (kind === 'cloudy') return cloudBody('#F3F6FA');
	if (kind === 'fog')
		return (
			<g>
				{cloudBody('#F7F4EC', 'open')}
				{[0, 1].map((i) => (
					<rect
						key={i}
						x={-150 + wave * (i ? 12 : -12)}
						y={62 + i * 34}
						width={300}
						height={18}
						rx={9}
						fill="#FFFFFF"
						opacity={0.9}
					/>
				))}
			</g>
		);
	if (kind === 'storm')
		return (
			<g>
				<path
					d="M10 40L-34 118H0L-16 178L52 92H16L40 40Z"
					fill={YELLOW}
					transform={`translate(0 ${wave * 5})`}
				/>
				<path d={CLOUD} fill="#8D9BB8" transform="translate(5 0)" />
				<Face {...face} y={-12} ink="#1E2740" mouth="open" />
			</g>
		);
	if (kind === 'rain')
		return (
			<g transform="translate(0 30)">
				<path
					d="M0 -110C40 -50 84 -12 84 38A84 84 0 0 1 -84 38C-84 -12 -40 -50 0 -110Z"
					fill="#5DB8F5"
				/>
				<Face {...face} y={30} ink="#143A5C" />
				<g transform={`rotate(${wave * 4} 96 60)`}>
					<path
						d="M96 70V-150"
						stroke="#7A4A2B"
						strokeWidth={10}
						strokeLinecap="round"
					/>
					<path
						d="M-70 -120C-60 -220 240 -220 250 -120Q210 -146 170 -120Q132 -146 92 -120Q52 -146 12 -120Q-30 -146 -70 -120Z"
						fill="#FF6B5E"
						transform="translate(0 -8)"
					/>
					<circle cx={96} cy={62} r={17} fill="#3E9FE0" />
				</g>
			</g>
		);
	return (
		<g>
			<path
				d={`M-92 60L-150 ${18 - wave * 10}M92 60L150 ${18 + wave * 10}`}
				stroke="#7A4A2B"
				strokeWidth={11}
				strokeLinecap="round"
			/>
			<circle cy={82} r={98} fill="#FFFFFF" />
			<circle cy={-42} r={86} fill="#FFFFFF" />
			<path d="M-66 14Q0 48 66 14L70 40Q0 74 -70 40Z" fill="#E8484A" />
			<rect x={30} y={36} width={32} height={66} rx={10} fill="#E8484A" />
			<circle cy={112} r={9} fill={NAVY} />
			<path d="M-70 -104H70V-90H-70ZM-46 -170H46V-100H-46Z" fill={NAVY} />
			<rect x={-46} y={-122} width={92} height={16} fill="#E8484A" />
			<Face {...face} y={-46} mouth="smile" />
		</g>
	);
};

// 카드 위에서 출발해 카드 뒤를 지나 아래로 갔다가 돌아온다
const Wander: React.FC<{readonly kind: Kind; readonly night: boolean}> = (
	props,
) => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const p = frame / durationInFrames;
	const a = TAU * p - 0.35 * Math.sin(TAU * 2 * p);
	const x = 540 + 310 * Math.sin(a);
	const y = 925 - 510 * Math.cos(a) + Math.sin(TAU * p * 8) * 14;
	const look = Math.cos(a);
	return (
		<div
			style={{
				position: 'absolute',
				left: x - 200,
				top: y - 200,
				rotate: `${look * 7}deg`,
			}}
		>
			<Interactive.Div name="캐릭터" style={{width: 400, height: 400}}>
				<svg
					width={400}
					height={400}
					viewBox="-200 -200 400 400"
					style={{overflow: 'visible'}}
				>
					<Buddy {...props} look={look} />
				</svg>
			</Interactive.Div>
		</div>
	);
};

const deg = (n: number) => `${Math.round(n) || 0}°`.replace('-', '−');

type TipType = 'snow' | 'rain' | 'cold' | 'hot' | 'good';

// 오늘 이후 일주일에서 가장 챙길 만한 것 하나를 고른다
const tipFor = (
	d: WeatherData,
): {readonly type: TipType; readonly weekday: string} => {
	const ahead = d.days.slice(1);
	const pick = (type: TipType, day?: WeatherData['days'][number]) => ({
		type,
		weekday: day?.label === '오늘' ? '오늘' : (day?.weekday ?? ''),
	});
	const wet = ahead.find(
		(x) => ['rain', 'snow', 'storm'].includes(x.kind) && x.pop >= 50,
	);
	if (wet) return pick(wet.kind === 'snow' ? 'snow' : 'rain', wet);
	const cold = ahead.reduce((a, b) => (b.low < a.low ? b : a));
	if (cold.low <= 5) return pick('cold', cold);
	const hot = ahead.reduce((a, b) => (b.high > a.high ? b : a));
	if (hot.high >= 30) return pick('hot', hot);
	return pick('good');
};

// 글자가 길면 칸에 맞게 줄인다. 바깥에서 정한 크기에 대한 비율이라 크기 조절도 된다
const Fit: React.FC<{readonly max: number; readonly children: string}> = ({
	max,
	children,
}) => (
	<span
		style={{fontSize: `${Math.min(1, max / Math.max([...children].length, 1))}em`}}
	>
		{children}
	</span>
);

// 마지막 한마디 한 줄. 날씨에 맞는 줄만 보이고, 단어가 차례로 강조된다
const TipLineInner: React.FC<{
	readonly text: string;
	readonly show: boolean;
	readonly weekday: string;
	readonly second?: boolean;
	readonly style?: React.CSSProperties;
}> = ({text, show, weekday, second = false, style}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	if (!show) return null;
	const words = text.replaceAll('{요일}', weekday).split(/\s+/).filter(Boolean);
	const half = 1.7 * fps;
	const t = frame - 0.3 * fps - (second ? half : 0);
	const step = half / Math.max(words.length, 1);
	const now = Math.floor(t / step);
	// 둘째 줄의 마지막 단어는 끝까지 강조를 유지한다
	const active = second ? Math.min(now, words.length - 1) : now;
	const size = Math.min(1, 9.3 / Math.max([...words.join('  ')].length, 1));
	return (
		<div style={{lineHeight: 1.25, letterSpacing: -2, ...style}}>
			<div
				style={{
					display: 'flex',
					justifyContent: 'center',
					fontSize: `${size}em`,
				}}
			>
				{words.map((w, i) => (
					<span
						key={i}
						style={{
							padding: '0 14px 8px',
							borderRadius: 16,
							color: i === active ? NAVY : undefined,
							backgroundColor: i === active ? YELLOW : 'transparent',
						}}
					>
						{w}
					</span>
				))}
			</div>
		</div>
	);
};

const TipLine = Interactive.create({
	Component: TipLineInner,
	layout: 'none',
	schema: {
		text: {type: 'string', default: '', description: '글자'},
		...Interactive.textSchema,
	},
});

const Weekday: React.FC<{readonly children: string}> = ({children}) => (
	<div style={{fontSize: 42, fontWeight: 900}}>{children}</div>
);

// 일주일 중 하루 칸의 내용. 차례가 되면 노랗게 강조된다
const Day: React.FC<{
	readonly data: WeatherData;
	readonly index: number;
	readonly children: React.ReactNode;
}> = ({data, index, children}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const {days} = data;
	const d = days[index];
	const max = Math.max(...days.map((x) => x.high));
	const min = Math.min(...days.map((x) => x.low));
	const px = 96 / Math.max(max - min, 1);
	const on = Math.min(days.length - 1, Math.floor(frame / fps)) === index;
	const grow = spring({
		frame: frame - index * 3,
		fps,
		config: {damping: 200},
		durationInFrames: 22,
	});
	const top = 48 + (max - d.high) * px;
	const height = Math.max((d.high - d.low) * px, 14);
	const number = {
		position: 'absolute',
		width: '100%',
		fontSize: 36,
		lineHeight: '46px',
	} as const;
	return (
		<div
			style={{
				height: '100%',
				borderRadius: 'inherit',
				paddingTop: 12,
				boxSizing: 'border-box',
				textAlign: 'center',
				color: on ? NAVY : undefined,
				backgroundColor: on ? YELLOW : 'transparent',
			}}
		>
			<div style={{height: 50, lineHeight: '50px'}}>{children}</div>
			<div style={{fontSize: 28, fontWeight: 600, lineHeight: 1.3}}>
				{d.date}
			</div>
			<svg width={110} height={110} viewBox="-190 -205 400 400">
				<Buddy kind={d.kind} night={false} />
			</svg>
			<div style={{position: 'relative', height: 196}}>
				<div style={{...number, top: top - 48, fontWeight: 800}}>
					{deg(d.high)}
				</div>
				<div
					style={{
						position: 'absolute',
						left: '50%',
						top,
						width: 22,
						height: height * grow,
						marginLeft: -11,
						borderRadius: 11,
						backgroundColor: 'currentColor',
					}}
				/>
				<div style={{...number, top: top + height + 2, fontWeight: 500}}>
					{deg(d.low)}
				</div>
			</div>
		</div>
	);
};

// 카드 안 한 장면. 첫 장면은 0프레임부터 다 보이고 마지막 장면은 끝까지 남는다
const Page: React.FC<{
	readonly length: number;
	readonly first?: boolean;
	readonly last?: boolean;
	readonly children: React.ReactNode;
}> = ({length, first = false, last = false, children}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const enter = first
		? 1
		: spring({frame, fps, config: {damping: 200}, durationInFrames: 16});
	const leave = last
		? 1
		: interpolate(frame, [length - 8, length - 1], [1, 0], CLAMP);
	return (
		<div
			style={{
				position: 'absolute',
				inset: 0,
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'center',
				opacity: enter * leave,
				translate: `0 ${(1 - enter) * 30}px`,
			}}
		>
			{children}
		</div>
	);
};

const Card: React.FC<{
	readonly data: WeatherData;
	readonly place: string;
	readonly desc: string;
}> = ({data, place, desc}) => {
	const tip = tipFor(data);
	return (
		<Interactive.Div
			name="유리 카드"
			style={{
				position: 'absolute',
				left: 72,
				top: 600,
				width: 936,
				height: 690,
				boxSizing: 'border-box',
				padding: '44px 56px',
				display: 'flex',
				flexDirection: 'column',
				borderRadius: 56,
				backgroundColor: 'var(--glass)',
				backdropFilter: 'blur(22px) saturate(1.3)',
				border: '3px solid var(--edge)',
				boxShadow: '0 24px 60px rgba(10,25,60,.22)',
				whiteSpace: 'nowrap',
			}}
		>
			<div
				style={{
					display: 'flex',
					justifyContent: 'space-between',
					alignItems: 'center',
					paddingBottom: 26,
				}}
			>
				<Interactive.Div name="지역 이름" style={{fontSize: 60, fontWeight: 900}}>
					<Fit max={8.5}>{place}</Fit>
				</Interactive.Div>
				<div style={{lineHeight: 1.35, textAlign: 'right'}}>
					<Interactive.Div name="날짜" style={{fontSize: 34, fontWeight: 600}}>
						{data.dateLabel}
					</Interactive.Div>
					<Interactive.Div name="시각" style={{fontSize: 34, fontWeight: 600}}>
						{data.timeLabel}
					</Interactive.Div>
				</div>
			</div>
			<Interactive.Div
				name="구분선"
				style={{height: 3, backgroundColor: 'var(--rule)'}}
			/>
			<div style={{position: 'relative', flex: 1}}>
				<Sequence name="현재 날씨" durationInFrames={120} layout="none">
					<Page first length={120}>
						<div
							style={{
								display: 'flex',
								alignItems: 'center',
								justifyContent: 'space-between',
							}}
						>
							<Interactive.Div
								name="현재 기온"
								style={{
									fontSize: 230,
									fontWeight: 800,
									lineHeight: 1.1,
									letterSpacing: -8,
								}}
							>
								{deg(data.temp)}
							</Interactive.Div>
							<Interactive.Div
								name="날씨 이름"
								style={{fontSize: 84, fontWeight: 900}}
							>
								<Fit max={5}>{desc}</Fit>
							</Interactive.Div>
						</div>
						<div
							style={{
								display: 'flex',
								justifyContent: 'space-between',
								marginTop: 24,
							}}
						>
							<div style={{display: 'flex', alignItems: 'baseline', gap: 14}}>
								<Interactive.Div
									name="체감 글자"
									style={{fontSize: 44, fontWeight: 500}}
								>
									체감온도
								</Interactive.Div>
								<Interactive.Div
									name="체감 숫자"
									style={{fontSize: 44, fontWeight: 800}}
								>
									{deg(data.feels)}
								</Interactive.Div>
							</div>
							<div style={{display: 'flex', alignItems: 'baseline', gap: 14}}>
								<Interactive.Div
									name="습도 글자"
									style={{fontSize: 44, fontWeight: 500}}
								>
									습도
								</Interactive.Div>
								<Interactive.Div
									name="습도 숫자"
									style={{fontSize: 44, fontWeight: 800}}
								>
									{data.humidity}%
								</Interactive.Div>
							</div>
							<div style={{display: 'flex', alignItems: 'baseline', gap: 14}}>
								<Interactive.Div
									name="바람 글자"
									style={{fontSize: 44, fontWeight: 500}}
								>
									바람
								</Interactive.Div>
								<Interactive.Div
									name="바람 숫자"
									style={{fontSize: 44, fontWeight: 800}}
								>
									{data.wind.toFixed(1)}m/s
								</Interactive.Div>
							</div>
						</div>
					</Page>
				</Sequence>
				<Sequence
					name="일주일 날씨"
					from={120}
					durationInFrames={210}
					layout="none"
				>
					<Page length={210}>
						<div style={{display: 'flex', margin: '0 -28px', paddingTop: 10}}>
							<Interactive.Div
								name="어제 칸"
								style={{width: 126, height: 440, borderRadius: 28}}
							>
								<Day data={data} index={0}>
									<Interactive.Div
										name="어제 글자"
										style={{fontSize: 42, fontWeight: 900}}
									>
										어제
									</Interactive.Div>
								</Day>
							</Interactive.Div>
							<Interactive.Div
								name="오늘 칸"
								style={{width: 126, height: 440, borderRadius: 28}}
							>
								<Day data={data} index={1}>
									<Interactive.Div
										name="오늘 글자"
										style={{fontSize: 42, fontWeight: 900}}
									>
										오늘
									</Interactive.Div>
								</Day>
							</Interactive.Div>
							<Interactive.Div
								name="셋째 날 칸"
								style={{width: 126, height: 440, borderRadius: 28}}
							>
								<Day data={data} index={2}><Weekday>{data.days[2].label}</Weekday></Day>
							</Interactive.Div>
							<Interactive.Div
								name="넷째 날 칸"
								style={{width: 126, height: 440, borderRadius: 28}}
							>
								<Day data={data} index={3}><Weekday>{data.days[3].label}</Weekday></Day>
							</Interactive.Div>
							<Interactive.Div
								name="다섯째 날 칸"
								style={{width: 126, height: 440, borderRadius: 28}}
							>
								<Day data={data} index={4}><Weekday>{data.days[4].label}</Weekday></Day>
							</Interactive.Div>
							<Interactive.Div
								name="여섯째 날 칸"
								style={{width: 126, height: 440, borderRadius: 28}}
							>
								<Day data={data} index={5}><Weekday>{data.days[5].label}</Weekday></Day>
							</Interactive.Div>
							<Interactive.Div
								name="일곱째 날 칸"
								style={{width: 126, height: 440, borderRadius: 28}}
							>
								<Day data={data} index={6}><Weekday>{data.days[6].label}</Weekday></Day>
							</Interactive.Div>
						</div>
					</Page>
				</Sequence>
				<Sequence
					name="마지막 한마디"
					from={330}
					durationInFrames={120}
					layout="none"
				>
					<Page last length={120}>
						<div style={{display: 'flex', flexDirection: 'column', gap: 22}}>
							<TipLine
								name="눈 소식 첫째 줄"
								text="{요일} 눈 소식"
								show={tip.type === 'snow'}
								weekday={tip.weekday}
								style={{fontSize: 92, fontWeight: 900}}
							/>
							<TipLine
								name="눈 소식 둘째 줄"
								text="미끄럼 조심하세요"
								show={tip.type === 'snow'}
								weekday={tip.weekday}
								second
								style={{fontSize: 92, fontWeight: 900}}
							/>
							<TipLine
								name="비 소식 첫째 줄"
								text="{요일} 비 소식"
								show={tip.type === 'rain'}
								weekday={tip.weekday}
								style={{fontSize: 92, fontWeight: 900}}
							/>
							<TipLine
								name="비 소식 둘째 줄"
								text="우산을 챙기세요"
								show={tip.type === 'rain'}
								weekday={tip.weekday}
								second
								style={{fontSize: 92, fontWeight: 900}}
							/>
							<TipLine
								name="추울 때 첫째 줄"
								text="{요일} 가장 추워요"
								show={tip.type === 'cold'}
								weekday={tip.weekday}
								style={{fontSize: 92, fontWeight: 900}}
							/>
							<TipLine
								name="추울 때 둘째 줄"
								text="따뜻하게 입으세요"
								show={tip.type === 'cold'}
								weekday={tip.weekday}
								second
								style={{fontSize: 92, fontWeight: 900}}
							/>
							<TipLine
								name="더울 때 첫째 줄"
								text="{요일} 가장 더워요"
								show={tip.type === 'hot'}
								weekday={tip.weekday}
								style={{fontSize: 92, fontWeight: 900}}
							/>
							<TipLine
								name="더울 때 둘째 줄"
								text="물을 자주 드세요"
								show={tip.type === 'hot'}
								weekday={tip.weekday}
								second
								style={{fontSize: 92, fontWeight: 900}}
							/>
							<TipLine
								name="좋은 날 첫째 줄"
								text="이번 주는"
								show={tip.type === 'good'}
								weekday={tip.weekday}
								style={{fontSize: 92, fontWeight: 900}}
							/>
							<TipLine
								name="좋은 날 둘째 줄"
								text="나들이하기 좋아요"
								show={tip.type === 'good'}
								weekday={tip.weekday}
								second
								style={{fontSize: 92, fontWeight: 900}}
							/>
						</div>
					</Page>
				</Sequence>
			</div>
		</Interactive.Div>
	);
};

// 유리 카드 위에서 1초에 한 번 통통 튄다. 바닥에 닿을 때 납작해졌다가 펴진다
const Bounce: React.FC<{readonly children: React.ReactNode}> = ({children}) => {
	const frame = useCurrentFrame();
	const t = (frame % 30) / 30;
	// 앞 0.2초는 바닥에서 눌리고, 나머지 시간은 공중에 있다
	const air = interpolate(t, [0.2, 1], [0, 1], CLAMP);
	const up = 4 * air * (1 - air);
	const press = t < 0.2 ? Math.sin((t / 0.2) * Math.PI) : 0;
	const stretch = 0.07 * Math.abs(1 - 2 * air) * Math.min(1, up * 4);
	return (
		<div
			style={{
				position: 'absolute',
				inset: 0,
				pointerEvents: 'none',
				transformOrigin: '242px 606px',
				translate: `0 ${-130 * up}px`,
				scale: `${1 + 0.14 * press - stretch} ${1 - 0.2 * press + stretch}`,
			}}
		>
			<div style={{pointerEvents: 'auto'}}>{children}</div>
		</div>
	);
};

// 글자가 하나씩 흐릿하게 떠오르며 또렷해진다
const SoftBlurInInner: React.FC<{
	readonly text: string;
	readonly font?: string;
	readonly style?: React.CSSProperties;
}> = ({text, font = '기본', style}) => {
	const fontStyle = useKoreanFontChoice(font, text);
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	return (
		<div style={{whiteSpace: 'pre', ...style, ...fontStyle}}>
			{[...text].map((char, i) => {
				const start = (0.2 + i * 0.07) * fps;
				const p = interpolate(frame, [start, start + 0.9 * fps], [0, 1], {
					...CLAMP,
					easing: Easing.bezier(0.22, 1, 0.36, 1),
				});
				return (
					<span
						key={i}
						style={{
							display: 'inline-block',
							opacity: p,
							filter: p < 1 ? `blur(${(1 - p) * 14}px)` : undefined,
							translate: `0 ${(1 - p) * 18}px`,
						}}
					>
						{char}
					</span>
				);
			})}
		</div>
	);
};

const SoftBlurIn = Interactive.create({
	Component: SoftBlurInInner,
	layout: 'none',
	schema: {
		text: {type: 'string', default: '', description: '글자'},
		font: koreanFontField,
		...Interactive.textSchema,
	},
});

export const WeatherVideo: React.FC<WeatherVideoProps> = ({
	data: received,
	error,
	지역이름,
	날씨이름,
}) => {
	useKoreanFont();
	// 코드를 고친 직후에는 Studio가 예전 형식의 날씨를 잠깐 넘길 수 있다
	const data = received?.days?.length ? received : null;
	const kind = data?.kind ?? 'cloudy';
	const night = data?.night ?? false;
	const dark = night || kind === 'storm';
	const theme: Vars = {
		position: 'absolute',
		inset: 0,
		overflow: 'hidden',
		fontFamily: `${FONT}, "Malgun Gothic", sans-serif`,
		color: dark ? '#FFFFFF' : NAVY,
		'--glass': dark ? 'rgba(12,22,54,.52)' : 'rgba(255,255,255,.46)',
		'--edge': `rgba(255,255,255,${dark ? 0.35 : 0.75})`,
		'--rule': dark ? 'rgba(255,255,255,.3)' : 'rgba(14,35,71,.2)',
	};
	return (
		<>
			<div style={theme}>
				<Sky kind={kind} night={night} />
				<Wander kind={kind} night={night} />
				{data ? (
					<>
						<Card
							data={data}
							place={지역이름.trim() || data.place}
							desc={textOf(날씨이름, data.desc)}
						/>
						<Interactive.Div
							name="출처"
							style={{
								position: 'absolute',
								bottom: 330,
								width: '100%',
								textAlign: 'center',
								fontSize: 26,
								fontWeight: 600,
							}}
						>
							날씨 자료 · OpenWeatherMap, Open-Meteo.com
						</Interactive.Div>
					</>
				) : (
					<div
						style={{
							position: 'absolute',
							left: 72,
							right: 72,
							top: 760,
							padding: '70px 40px',
							borderRadius: 56,
							textAlign: 'center',
							color: NAVY,
							backgroundColor: 'rgba(255,255,255,.55)',
							backdropFilter: 'blur(22px)',
						}}
					>
						<div style={{fontSize: 64, fontWeight: 900}}>
							날씨를 불러오지 못했어요
						</div>
						<div style={{fontSize: 44, fontWeight: 600, marginTop: 20}}>
							{error ?? '새로고침(F5)해 주세요'}
						</div>
					</div>
				)}
			</div>
			<Bounce>
				<CanvasImage
					name="귀여운 아이콘"
					src={staticFile('귀여운 아이콘-배경제거.png')}
					style={{
						position: 'absolute',
						left: 100,
						top: 366,
						width: 285,
						height: 240,
						translate: '698.6px 1340.7px'
					}}
				/>
			</Bounce>
			<Sequence
				name="MapFlyover"
				width={720}
				height={1280}
				durationInFrames={240}
				style={{
					position: 'absolute',
					scale: 0.443,
					translate: '-200.5px 996.5px'
				}}
			>
				<FlyoverVideo />
			</Sequence>
			<SoftBlurIn
				name="사랑하는 사람 글자"
				text={'사랑하는 사람과  만나요'}
				font={'주아'}
				style={{
					position: 'absolute',
					translate: '166px 101px',
					fontFamily: 'sans-serif',
					fontSize: 81,
					color: '#e01313',
					scale: 1.07,
					fontStyle: 'oblique'
				}}
				durationInFrames={115}
			/>
		</>
	);
};
