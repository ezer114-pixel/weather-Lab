import React from 'react';
import {
	AbsoluteFill,
	Easing,
	Sequence,
	interpolate,
	interpolateColors,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';

export type ProductPromoProps = {
	readonly name: readonly [string, string];
	readonly points: readonly string[];
	readonly listPrice: number;
	readonly discount: number;
	readonly salePrice: number;
	readonly cta: string;
};

const AQUA = '#D5EDF1';
const INK = '#0C3B4A';
const CORAL = '#D9411E';
const FONT = '"Noto Sans KR", "Malgun Gothic", sans-serif';
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const won = (n: number) => n.toLocaleString('ko-KR');

// 장면이 바뀌는 시각(초): 후킹 0, 포인트 3, 할인 8, 주문 12
const CUT = {points: 3, price: 8, cta: 12} as const;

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
	return (
		<div style={{...style, opacity: p, translate: `${(1 - p) * -40}px 0`}}>
			{children}
		</div>
	);
};

const Column: React.FC<{
	readonly left: number;
	readonly fadeOut?: boolean;
	readonly children: React.ReactNode;
}> = ({left, fadeOut = true, children}) => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const opacity = fadeOut
		? interpolate(
				frame,
				[durationInFrames - 8, durationInFrames - 1],
				[1, 0],
				CLAMP,
			)
		: 1;
	return (
		<div
			style={{
				position: 'absolute',
				left,
				top: 0,
				bottom: 0,
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'center',
				alignItems: 'flex-start',
				opacity,
			}}
		>
			{children}
		</div>
	);
};

const Jar: React.FC<{readonly open: number; readonly label: string}> = ({
	open,
	label,
}) => (
	<svg
		width={640}
		height={760}
		viewBox="-320 -420 640 760"
		style={{overflow: 'visible'}}
	>
		<defs>
			<linearGradient id="jar-body" x1="0" x2="1">
				<stop offset="0" stopColor="#C3DBE1" />
				<stop offset="0.22" stopColor="#FFFFFF" />
				<stop offset="0.7" stopColor="#F4FAFB" />
				<stop offset="1" stopColor="#B4D0D8" />
			</linearGradient>
			<linearGradient id="jar-lid" x1="0" x2="1">
				<stop offset="0" stopColor="#0A303D" />
				<stop offset="0.25" stopColor="#2A6A7D" />
				<stop offset="0.6" stopColor="#124A5B" />
				<stop offset="1" stopColor="#08262F" />
			</linearGradient>
		</defs>
		<ellipse cx={0} cy={262} rx={270} ry={24} fill={INK} opacity={0.18} />
		{/* 뚜껑이 닫히면 크림이 낮아져 밖으로 비치지 않는다 */}
		<g transform={`translate(0 -40) scale(1 ${0.7 + 0.3 * open}) translate(0 40)`}>
			<path
				d="M-176 -40C-176 -96 -96 -92 -70 -118C-44 -146 6 -150 14 -186C52 -158 40 -126 76 -110C118 -92 176 -92 176 -40Z"
				fill="#FFFFFF"
			/>
			<path
				d="M-128 -62C-60 -92 40 -66 108 -92M-66 -98C-20 -118 30 -104 50 -126"
				fill="none"
				stroke="#CFE3E8"
				strokeWidth={9}
				strokeLinecap="round"
			/>
		</g>
		<rect x={-206} y={-52} width={412} height={40} rx={10} fill="#DDEBEF" />
		<path
			d="M-236 -14Q-236 -28 -222 -28H222Q236 -28 236 -14V200Q236 258 178 258H-178Q-236 258 -236 200Z"
			fill="url(#jar-body)"
		/>
		<text
			x={0}
			y={122}
			textAnchor="middle"
			fontFamily={FONT}
			fontSize={50}
			fontWeight={900}
			letterSpacing={-1}
			fill={INK}
		>
			{label}
		</text>
		<g
			transform={`translate(${open * 130} ${open * -200}) rotate(${open * 16})`}
		>
			<rect x={-244} y={-168} width={488} height={136} rx={26} fill="url(#jar-lid)" />
			<rect x={-244} y={-62} width={488} height={8} fill="#08262F" opacity={0.5} />
		</g>
	</svg>
);

// 배경과 크림 용기는 장면이 바뀌어도 이어진다.
const Stage: React.FC<{readonly label: string}> = ({label}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const t = frame / fps;
	const ease = {...CLAMP, easing: Easing.inOut(Easing.cubic)};
	const times = [
		CUT.points - 0.2,
		CUT.points + 0.5,
		CUT.price - 0.2,
		CUT.price + 0.5,
		CUT.cta - 0.2,
		CUT.cta + 0.5,
	];
	const x = interpolate(t, times, [1390, 480, 480, 1560, 1560, 1430], ease);
	const size = interpolate(t, times, [1.12, 1, 1, 0.82, 0.82, 1.08], ease);
	const pop = spring({frame, fps, config: {damping: 16}});
	const open = interpolate(
		t,
		[CUT.points + 0.4, CUT.points + 1.1, CUT.price - 0.5, CUT.price - 0.1],
		[0, 1, 1, 0],
		ease,
	);
	const coral = interpolate(t, [CUT.price - 0.1, CUT.price + 0.5], [0, 2100], ease);
	const aqua = interpolate(t, [CUT.cta - 0.1, CUT.cta + 0.5], [0, 2100], ease);
	const y = 560 + Math.sin(t * 1.8) * 8;
	const onCoral = coral > 0 && aqua < 2100;
	return (
		<AbsoluteFill>
			<svg width={1920} height={1080}>
				{[0, 1, 2].map((i) => {
					const cycle = (t / 3 + i / 3) % 1;
					return (
						<circle
							key={i}
							cx={x}
							cy={580}
							r={260 + cycle * 560}
							fill="none"
							stroke="#FFFFFF"
							strokeWidth={26 * (1 - cycle)}
							opacity={(1 - cycle) * pop}
						/>
					);
				})}
				<circle cx={x} cy={580} r={400 * pop} fill="#FFFFFF" opacity={0.6} />
				{coral > 0 ? <circle cx={x} cy={580} r={coral} fill={CORAL} /> : null}
				{onCoral ? (
					<circle
						cx={x}
						cy={580}
						r={Math.min(330, coral)}
						fill={interpolateColors(t, [CUT.price, CUT.price + 0.5], [CORAL, '#F07A5C'])}
					/>
				) : null}
				{aqua > 0 ? <circle cx={x} cy={580} r={aqua} fill={AQUA} /> : null}
				{aqua > 0 ? (
					<circle cx={x} cy={580} r={Math.min(400, aqua)} fill="#FFFFFF" opacity={0.6} />
				) : null}
			</svg>
			<div
				style={{
					position: 'absolute',
					left: x - 320,
					top: y - 380,
					scale: size * interpolate(pop, [0, 1], [0.85, 1]),
					opacity: interpolate(frame, [0, 8], [0, 1], CLAMP),
				}}
			>
				<Jar open={open} label={label} />
			</div>
		</AbsoluteFill>
	);
};

const Hook: React.FC<ProductPromoProps> = ({name}) => (
	<Column left={140}>
		{name.map((line, i) => (
			<Enter
				key={line}
				delay={0.15 + i * 0.18}
				style={{fontSize: 200, fontWeight: 900, lineHeight: 1.18, letterSpacing: -8}}
			>
				{line}
			</Enter>
		))}
	</Column>
);

const ICONS = [
	// 물방울
	<path key="drop" d="M50 16C50 16 24 46 24 62A26 26 0 0 0 76 62C76 46 50 16 50 16Z" />,
	// 확인된 방패
	<path key="shield" d="M50 14L80 25V50C80 68 66 80 50 87C34 80 20 68 20 50V25ZM36 50L46 61L65 39" />,
	// 잎
	<path key="leaf" d="M22 80C22 80 30 62 46 50M30 70C14 40 40 18 80 20C84 60 60 84 30 70Z" />,
];

const Points: React.FC<ProductPromoProps> = ({points}) => (
	<Column left={940}>
		<div style={{display: 'flex', flexDirection: 'column', gap: 64}}>
			{points.map((point, i) => (
				<Enter
					key={point}
					delay={0.35 + i * 1.2}
					style={{display: 'flex', alignItems: 'center', gap: 44}}
				>
					<svg width={132} height={132} viewBox="0 0 100 100">
						<g
							fill="none"
							stroke={INK}
							strokeWidth={7}
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							{ICONS[i % ICONS.length]}
						</g>
					</svg>
					<div style={{fontSize: 84, fontWeight: 900, letterSpacing: -2}}>{point}</div>
				</Enter>
			))}
		</div>
	</Column>
);

const Price: React.FC<ProductPromoProps> = ({listPrice, discount, salePrice}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const ease = {...CLAMP, easing: Easing.out(Easing.cubic)};
	const d = Math.round(
		interpolate(frame, [0.4 * fps, 1.2 * fps], [0, discount], ease),
	);
	const strike = interpolate(frame, [1.2 * fps, 1.5 * fps], [0, 1], ease);
	const sale = interpolate(
		frame,
		[1.5 * fps, 2.2 * fps],
		[listPrice, salePrice],
		ease,
	);
	const show = useEnter(1.4, 0.4);
	return (
		<Column left={130}>
			<Enter
				delay={0.35}
				style={{
					color: '#fff',
					fontSize: 150,
					fontWeight: 900,
					lineHeight: 1.1,
					letterSpacing: -4,
					fontVariantNumeric: 'tabular-nums',
				}}
			>
				{d}% 할인
			</Enter>
			<Enter
				delay={0.6}
				style={{
					position: 'relative',
					marginTop: 44,
					color: '#FFE9E2',
					fontSize: 84,
					fontWeight: 700,
					lineHeight: 1.2,
				}}
			>
				{won(listPrice)}원
				<div
					style={{
						position: 'absolute',
						left: -10,
						top: '54%',
						height: 8,
						width: `calc((100% + 20px) * ${strike})`,
						backgroundColor: '#fff',
					}}
				/>
			</Enter>
			<div
				style={{
					color: '#fff',
					fontSize: 290,
					fontWeight: 900,
					lineHeight: 1.15,
					letterSpacing: -12,
					whiteSpace: 'nowrap',
					fontVariantNumeric: 'tabular-nums',
					opacity: show,
				}}
			>
				{won(Math.round(sale / 10) * 10)}
				<span style={{fontSize: 150, letterSpacing: 0, marginLeft: 18}}>원</span>
			</div>
		</Column>
	);
};

const Order: React.FC<ProductPromoProps> = ({name, discount, salePrice, cta}) => {
	const frame = useCurrentFrame();
	const wave = Math.sin(((frame % 24) / 24) * Math.PI * 2);
	return (
		<Column left={140} fadeOut={false}>
			<Enter
				delay={0.35}
				style={{fontSize: 124, fontWeight: 900, letterSpacing: -4, lineHeight: 1.2}}
			>
				{name.join(' ')}
			</Enter>
			<Enter
				delay={0.45}
				style={{marginTop: 12, fontSize: 88, fontWeight: 900, letterSpacing: -2}}
			>
				<span style={{color: CORAL, marginRight: 28}}>{discount}%</span>
				{won(salePrice)}원
			</Enter>
			<Enter delay={0.6} style={{marginTop: 72}}>
				<div
					style={{
						display: 'flex',
						alignItems: 'center',
						gap: 32,
						padding: '34px 72px 38px',
						borderRadius: 999,
						backgroundColor: CORAL,
						color: '#fff',
						fontSize: 72,
						fontWeight: 900,
						lineHeight: 1.2,
						whiteSpace: 'nowrap',
						scale: 1 + 0.02 * (1 + wave),
					}}
				>
					{cta}
					<svg
						width={64}
						height={64}
						viewBox="0 0 64 64"
						style={{translate: `${wave * 6}px 4px`}}
					>
						<path
							d="M6 32H56M36 12L56 32L36 52"
							fill="none"
							stroke="#fff"
							strokeWidth={9}
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
					</svg>
				</div>
			</Enter>
		</Column>
	);
};

export const ProductPromo: React.FC<ProductPromoProps> = (props) => {
	const {fps, durationInFrames} = useVideoConfig();
	const at = (sec: number) => Math.round(sec * fps);
	const expected =
		Math.round((props.listPrice * (1 - props.discount / 100)) / 10) * 10;
	if (expected !== props.salePrice) {
		console.warn(`판매가 확인 필요: 계산값 ${expected}원, 입력값 ${props.salePrice}원`);
	}

	return (
		<AbsoluteFill
			style={{
				backgroundColor: AQUA,
				color: INK,
				fontFamily: FONT,
				wordBreak: 'keep-all',
			}}
		>
			<Stage label={props.name.join(' ')} />
			<Sequence name="제품 소개" durationInFrames={at(CUT.points)}>
				<Hook {...props} />
			</Sequence>
			<Sequence
				name="핵심 포인트"
				from={at(CUT.points)}
				durationInFrames={at(CUT.price - CUT.points)}
			>
				<Points {...props} />
			</Sequence>
			<Sequence
				name="할인 가격"
				from={at(CUT.price)}
				durationInFrames={at(CUT.cta - CUT.price)}
			>
				<Price {...props} />
			</Sequence>
			<Sequence
				name="주문 버튼"
				from={at(CUT.cta)}
				durationInFrames={durationInFrames - at(CUT.cta)}
			>
				<Order {...props} />
			</Sequence>
		</AbsoluteFill>
	);
};
