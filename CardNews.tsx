import {TransitionSeries, linearTiming} from '@remotion/transitions';
import {fade} from '@remotion/transitions/fade';
import React from 'react';
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';

export type CardSlide = {
	readonly kind: 'cover' | 'desk' | 'timer' | 'note' | 'calendar' | 'cta';
	readonly title: string;
	readonly sub?: string;
	readonly bullets?: readonly string[];
};

export type CardNewsProps = {readonly slides: readonly CardSlide[]};

// 총 길이 = 장 수 × 90 − (장 수 − 1) × 18. 6장이면 450프레임(15초).
const SLIDE = 90;
const TRANS = 18;

const BOARD = '#1D4B3A';
const PAPER = '#F1F5F1';
const YELLOW = '#FFD54A';
const PALE = '#CFE0D6';
const FONT = '"Noto Sans KR", "Malgun Gothic", sans-serif';
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const useEnter = (delay: number, duration = 18) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	return spring({
		frame: frame - delay,
		fps,
		config: {damping: 200},
		durationInFrames: duration,
	});
};

const useDraw = (from: number, to: number) =>
	interpolate(useCurrentFrame(), [from, to], [0, 1], {
		...CLAMP,
		easing: Easing.inOut(Easing.cubic),
	});

const Rise: React.FC<{
	readonly delay: number;
	readonly style?: React.CSSProperties;
	readonly children: React.ReactNode;
}> = ({delay, style, children}) => {
	const p = useEnter(delay);
	return (
		<div style={{...style, opacity: p, translate: `0 ${(1 - p) * 24}px`}}>
			{children}
		</div>
	);
};

// 60분 시계에서 20분만큼 채워지는 타이머
const Timer: React.FC<{
	readonly size: number;
	readonly face: string;
	readonly ink: string;
	readonly from: number;
	readonly to: number;
}> = ({size, face, ink, from, to}) => {
	const angle = Math.max(0.001, useDraw(from, to) * 120);
	const rad = (angle * Math.PI) / 180;
	const x = 200 + 150 * Math.sin(rad);
	const y = 200 - 150 * Math.cos(rad);
	return (
		<svg width={size} height={size} viewBox="0 0 400 400">
			<circle cx={200} cy={200} r={192} fill={face} />
			<path d={`M200 200V50A150 150 0 0 1 ${x} ${y}Z`} fill={YELLOW} />
			{Array.from({length: 12}, (_, i) => (
				<line
					key={i}
					x1={200}
					y1={18}
					x2={200}
					y2={i % 3 === 0 ? 44 : 34}
					stroke={ink}
					strokeWidth={i % 3 === 0 ? 8 : 5}
					strokeLinecap="round"
					transform={`rotate(${i * 30} 200 200)`}
				/>
			))}
			<line
				x1={200}
				y1={200}
				x2={x}
				y2={y}
				stroke={ink}
				strokeWidth={9}
				strokeLinecap="round"
			/>
			<circle cx={200} cy={200} r={15} fill={ink} />
		</svg>
	);
};

const Desk: React.FC = () => {
	const light = useDraw(26, 42);
	const book = useEnter(18);
	return (
		<svg width={936} height={460} viewBox="0 0 936 460">
			<path d="M212 118L60 400H470L318 118Z" fill={YELLOW} opacity={light * 0.75} />
			<path
				d="M640 400V250L460 90L290 90"
				fill="none"
				stroke={BOARD}
				strokeWidth={16}
				strokeLinejoin="round"
				strokeLinecap="round"
			/>
			<path d="M222 60H308L340 128H190Z" fill={BOARD} />
			<rect x={570} y={380} width={140} height={22} rx={8} fill={BOARD} />
			<g opacity={book} transform={`translate(0 ${(1 - book) * -40})`}>
				<path
					d="M265 392Q190 352 110 380V318Q190 290 265 330Q340 290 420 318V380Q340 352 265 392Z"
					fill="#fff"
					stroke={BOARD}
					strokeWidth={10}
					strokeLinejoin="round"
				/>
				<path d="M265 330V392" stroke={BOARD} strokeWidth={10} />
			</g>
			<rect x={0} y={402} width={936} height={20} rx={6} fill={BOARD} />
		</svg>
	);
};

const Note: React.FC = () => {
	const write = useDraw(26, 62);
	return (
		<div
			style={{
				width: 936,
				height: 400,
				boxSizing: 'border-box',
				padding: '44px 56px',
				backgroundColor: '#fff',
				borderTop: `28px solid ${BOARD}`,
			}}
		>
			<div style={{fontSize: 38, fontWeight: 700, color: '#54776A'}}>
				오늘의 한 줄
			</div>
			<div style={{marginTop: 40, borderBottom: `5px solid ${PALE}`}}>
				<div
					style={{
						display: 'inline-block',
						padding: '0 12px 12px',
						fontSize: 72,
						fontWeight: 900,
						whiteSpace: 'nowrap',
						backgroundImage: `linear-gradient(transparent 62%, ${YELLOW} 62%, ${YELLOW} 90%, transparent 90%)`,
						clipPath: `inset(0 ${(1 - write) * 100}% 0 0)`,
					}}
				>
					20분이면 충분했다
				</div>
			</div>
			<div style={{marginTop: 76, borderBottom: `5px solid ${PALE}`}} />
		</div>
	);
};

const Calendar: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<svg width={936} height={300} viewBox="0 0 936 300">
			{Array.from({length: 30}, (_, i) => {
				const p = interpolate(frame, [22 + i * 1.3, 28 + i * 1.3], [0, 1], CLAMP);
				const x = (i % 10) * 95.2;
				const y = Math.floor(i / 10) * 100;
				return (
					<g key={i} transform={`translate(${x} ${y})`}>
						<rect width={79} height={79} rx={10} fill={PALE} />
						<rect width={79} height={79} rx={10} fill={BOARD} opacity={p} />
						<path
							d="M22 41L35 54L58 27"
							fill="none"
							stroke={YELLOW}
							strokeWidth={9}
							strokeLinecap="round"
							strokeLinejoin="round"
							pathLength={1}
							strokeDasharray={1}
							strokeDashoffset={1 - p}
							opacity={p === 0 ? 0 : 1}
						/>
					</g>
				);
			})}
		</svg>
	);
};

const VISUALS: Partial<Record<CardSlide['kind'], React.FC>> = {
	desk: Desk,
	timer: () => <Timer size={470} face="#fff" ink={BOARD} from={20} to={62} />,
	note: Note,
	calendar: Calendar,
};

const BodyCard: React.FC<{readonly slide: CardSlide}> = ({slide}) => {
	const Visual = VISUALS[slide.kind];
	return (
		<>
			<Rise
				delay={8}
				style={{
					position: 'absolute',
					top: 128,
					left: 72,
					fontSize: 92,
					fontWeight: 900,
					letterSpacing: -3,
					lineHeight: 1.2,
				}}
			>
				{slide.title}
			</Rise>
			<div style={{position: 'absolute', top: 272, left: 72}}>
				{slide.bullets?.map((bullet, i) => (
					<Rise
						key={bullet}
						delay={16 + i * 8}
						style={{
							display: 'flex',
							alignItems: 'center',
							gap: 22,
							height: 76,
							fontSize: 44,
							fontWeight: 700,
						}}
					>
						<svg width={40} height={40} viewBox="0 0 40 40">
							<path
								d="M6 21L16 31L35 9"
								fill="none"
								stroke="#2F8A63"
								strokeWidth={7}
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						</svg>
						{bullet}
					</Rise>
				))}
			</div>
			<Rise
				delay={12}
				style={{
					position: 'absolute',
					left: 72,
					width: 936,
					top: 462,
					height: 500,
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
				}}
			>
				{Visual ? <Visual /> : null}
			</Rise>
		</>
	);
};

const CoverCard: React.FC<{readonly slide: CardSlide}> = ({slide}) => (
	<>
		<Rise
			delay={2}
			style={{
				position: 'absolute',
				top: 136,
				left: 72,
				fontSize: 168,
				fontWeight: 900,
				letterSpacing: -7,
				lineHeight: 1.15,
				whiteSpace: 'pre-line',
			}}
		>
			{slide.title}
		</Rise>
		<Rise
			delay={12}
			style={{
				position: 'absolute',
				top: 556,
				left: 72,
				width: 380,
				fontSize: 44,
				fontWeight: 700,
				lineHeight: 1.45,
				color: PALE,
			}}
		>
			{slide.sub}
		</Rise>
		<Rise delay={6} style={{position: 'absolute', left: 500, top: 540}}>
			<Timer size={430} face={PAPER} ink={BOARD} from={12} to={62} />
		</Rise>
	</>
);

const CtaCard: React.FC<{readonly slide: CardSlide}> = ({slide}) => {
	const save = useDraw(18, 40);
	const share = useDraw(30, 52);
	const underline = useDraw(40, 62);
	const icon = {
		fill: 'none',
		stroke: YELLOW,
		strokeWidth: 12,
		strokeLinecap: 'round',
		strokeLinejoin: 'round',
		pathLength: 1,
		strokeDasharray: 1,
	} as const;
	return (
		<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
			<div style={{display: 'flex', gap: 130, marginBottom: 56}}>
				<svg width={200} height={200} viewBox="0 0 200 200">
					<path
						{...icon}
						d="M50 20H150V180L100 138L50 180Z"
						strokeDashoffset={1 - save}
						opacity={save === 0 ? 0 : 1}
					/>
				</svg>
				<svg width={200} height={200} viewBox="0 0 200 200">
					<path
						{...icon}
						d="M100 130V20M60 58L100 20L140 58"
						strokeDashoffset={1 - share}
						opacity={share === 0 ? 0 : 1}
					/>
					<path
						{...icon}
						d="M56 92H34V180H166V92H144"
						strokeDashoffset={1 - share}
						opacity={share === 0 ? 0 : 1}
					/>
				</svg>
			</div>
			<Rise
				delay={8}
				style={{fontSize: 160, fontWeight: 900, letterSpacing: -5, lineHeight: 1.2}}
			>
				{slide.title}
			</Rise>
			<div
				style={{
					width: 640 * underline,
					height: 14,
					marginTop: 12,
					backgroundColor: YELLOW,
				}}
			/>
			<Rise
				delay={18}
				style={{marginTop: 48, fontSize: 48, fontWeight: 700, color: PALE}}
			>
				{slide.sub}
			</Rise>
		</AbsoluteFill>
	);
};

const Card: React.FC<{
	readonly slide: CardSlide;
	readonly index: number;
	readonly total: number;
}> = ({slide, index, total}) => {
	const frame = useCurrentFrame();
	const dark = slide.kind === 'cover' || slide.kind === 'cta';
	const isLast = index === total - 1;
	// 배경이 겹쳐 바뀌는 동안 앞 장의 글자를 먼저 지워 두 장의 글자가 섞이지 않게 한다.
	const content = isLast
		? 1
		: interpolate(frame, [SLIDE - TRANS, SLIDE - TRANS + 9], [1, 0], CLAMP);
	const filled = interpolate(frame, [0, TRANS], [0, 1], CLAMP);
	return (
		<AbsoluteFill
			style={{
				backgroundColor: dark ? BOARD : PAPER,
				color: dark ? '#fff' : '#12302A',
				fontFamily: FONT,
				wordBreak: 'keep-all',
			}}
		>
			<AbsoluteFill style={{opacity: content}}>
				{slide.kind === 'cover' ? (
					<CoverCard slide={slide} />
				) : slide.kind === 'cta' ? (
					<CtaCard slide={slide} />
				) : (
					<BodyCard slide={slide} />
				)}
			</AbsoluteFill>
			<div
				style={{
					position: 'absolute',
					top: 72,
					left: 72,
					right: 72,
					display: 'flex',
					gap: 12,
				}}
			>
				{Array.from({length: total}, (_, i) => (
					<div
						key={i}
						style={{
							flex: 1,
							height: 10,
							backgroundColor: dark ? '#3B6B58' : PALE,
						}}
					>
						<div
							style={{
								height: '100%',
								width: i === index ? `${filled * 100}%` : 0,
								backgroundColor: dark ? YELLOW : '#2F8A63',
							}}
						/>
					</div>
				))}
			</div>
			<div
				style={{
					position: 'absolute',
					right: 72,
					bottom: 52,
					fontSize: 32,
					fontWeight: 800,
					fontVariantNumeric: 'tabular-nums',
				}}
			>
				{String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
			</div>
		</AbsoluteFill>
	);
};

export const CardNews: React.FC<CardNewsProps> = ({slides}) => (
	<AbsoluteFill>
		<TransitionSeries>
			{slides.map((slide, i) => (
				<React.Fragment key={slide.title}>
					{i > 0 ? (
						<TransitionSeries.Transition
							presentation={fade()}
							timing={linearTiming({durationInFrames: TRANS})}
						/>
					) : null}
					<TransitionSeries.Sequence durationInFrames={SLIDE}>
						<Card slide={slide} index={i} total={slides.length} />
					</TransitionSeries.Sequence>
				</React.Fragment>
			))}
		</TransitionSeries>
	</AbsoluteFill>
);
