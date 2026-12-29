import React from 'react';
import {
	AbsoluteFill,
	Easing,
	Interactive,
	Sequence,
	interpolate,
	interpolateColors,
	spring,
	useCurrentFrame,
	useVideoConfig,
	CanvasImage,
	staticFile,
} from 'remotion';

export type DataChartProps = {
	readonly unit: string;
	readonly bars: readonly {readonly label: string; readonly value: number}[];
	readonly highlightIndex: number;
};

const BG = '#211A45';
const BAR = '#8B7CE8';
const YELLOW = '#FFD43B';
const MUTED = '#C9C2EE';
const FONT = '"Noto Sans KR", "Malgun Gothic", sans-serif';
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const LEFT = 128;
const BASELINE = 910;
const PLOT_HEIGHT = 590;

// 장면 시각(초)
const T = {chart: 2, focus: 7.6, callout: 10.4} as const;

const useEase = (from: number, to: number) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	return interpolate(frame, [from * fps, to * fps], [0, 1], {
		...CLAMP,
		easing: Easing.inOut(Easing.cubic),
	});
};

// 숫자가 튀어 오르며 자리 잡는 스프링. 크기만 1을 살짝 넘고, 표시되는 값은 실제 값을 넘지 않는다.
const useBounce = (startSec: number) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	return spring({
		frame: frame - Math.round(startSec * fps),
		fps,
		config: {damping: 8, stiffness: 130, mass: 0.8},
	});
};

// 제목 묶음의 등장과 이동만 맡는다. 글자는 아래 DataChart 안에 직접 적어 Studio에서 고칠 수 있다.
const TitleMotion: React.FC<{readonly children: React.ReactNode}> = ({children}) => {
	const enter = useEase(0, 0.6);
	const move = useEase(T.chart - 0.1, T.chart + 0.6);
	return (
		<div
			style={{
				position: 'absolute',
				left: LEFT,
				top: interpolate(move, [0, 1], [380, 72]),
				transformOrigin: '0 0',
				scale: interpolate(move, [0, 1], [1, 0.46]),
				opacity: enter,
				translate: `0 ${(1 - enter) * -30}px`,
				whiteSpace: 'nowrap',
			}}
		>
			{children}
		</div>
	);
};

const Bar: React.FC<{
	readonly label: string;
	readonly value: number;
	readonly previous: number | null;
	readonly max: number;
	readonly x: number;
	readonly width: number;
	readonly start: number;
	readonly focus: number;
	readonly highlight: boolean;
}> = ({label, value, previous, max, x, width, start, focus, highlight}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = spring({
		frame: frame - Math.round(start * fps),
		fps,
		config: {damping: 200},
		durationInFrames: Math.round(0.9 * fps),
	});
	const pop = useBounce(start + 0.1);
	const focusPop = useBounce(T.focus + 0.1);
	const labelIn = useEase(T.chart + 0.3, T.chart + 0.8);
	const height = (value / max) * PLOT_HEIGHT * p;
	const previousHeight = previous === null ? 0 : (previous / max) * PLOT_HEIGHT;
	const gain = previous === null ? 0 : value - previous;
	return (
		<div style={{position: 'absolute', left: x, width, top: 0, height: 1080}}>
			<div
				style={{
					position: 'absolute',
					left: 0,
					right: 0,
					top: BASELINE - height,
					height,
					backgroundColor: highlight
						? interpolateColors(focus, [0, 1], [BAR, YELLOW])
						: BAR,
					opacity: highlight ? 1 : 1 - focus * 0.45,
				}}
			/>
			{highlight && gain > 0 ? (
				<div
					style={{
						position: 'absolute',
						left: 0,
						right: 0,
						top: BASELINE - height,
						height: height - previousHeight,
						boxSizing: 'border-box',
						borderBottom: `5px dashed ${BG}`,
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						color: BG,
						fontSize: 52,
						fontWeight: 900,
						opacity: focus,
					}}
				>
					<span style={{scale: focusPop}}>+{gain}</span>
				</div>
			) : null}
			<div
				style={{
					position: 'absolute',
					left: -60,
					right: -60,
					top: BASELINE - height - 96,
					textAlign: 'center',
					fontSize: 68,
					fontWeight: 900,
					lineHeight: '84px',
					fontVariantNumeric: 'tabular-nums',
					color: highlight
						? interpolateColors(focus, [0, 1], ['#FFFFFF', YELLOW])
						: '#fff',
					opacity: Math.min(1, p * 4),
					transformOrigin: '50% 100%',
					scale: (0.3 + 0.7 * pop) * (highlight ? 1 + 0.25 * focusPop : 1),
				}}
			>
				{Math.round(value * Math.min(1, p)).toLocaleString('ko-KR')}
			</div>
			<div
				style={{
					position: 'absolute',
					left: -40,
					right: -40,
					top: BASELINE + 18,
					textAlign: 'center',
					fontSize: 44,
					fontWeight: 700,
					opacity: labelIn,
				}}
			>
				{label}
			</div>
		</div>
	);
};

const Callout: React.FC<{
	readonly label: string;
	readonly value: number;
	readonly from: number;
	readonly unit: string;
	readonly note: string | null;
}> = ({label, value, from, unit, note}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const pop = useBounce(0);
	const count = spring({
		frame,
		fps,
		config: {damping: 200},
		durationInFrames: Math.round(0.9 * fps),
	});
	const shown = Math.round(from + (value - from) * Math.min(1, count));
	const noteIn = useEase(0.5, 1);
	return (
		<div
			style={{
				position: 'absolute',
				left: 1200,
				top: 300,
				whiteSpace: 'nowrap',
				fontWeight: 900,
			}}
		>
			<div
				style={{
					transformOrigin: '0 60%',
					scale: 0.4 + 0.6 * pop,
					opacity: Math.min(1, pop * 1.5),
				}}
			>
				<div style={{fontSize: 110, lineHeight: 1.2}}>{label}</div>
				<div style={{color: YELLOW, fontSize: 350, lineHeight: 1.1, letterSpacing: -12, fontVariantNumeric: 'tabular-nums'}}>
					{shown.toLocaleString('ko-KR')}
					<span style={{fontSize: 150, letterSpacing: 0, marginLeft: 20}}>{unit}</span>
				</div>
			</div>
			{note ? (
				<div style={{marginTop: 20, fontSize: 64, fontWeight: 700, opacity: noteIn}}>
					{note}
				</div>
			) : null}
		</div>
	);
};

export const DataChart: React.FC<DataChartProps> = ({
	unit,
	bars,
	highlightIndex,
}) => {
	const {fps, durationInFrames} = useVideoConfig();
	const at = (sec: number) => Math.round(sec * fps);
	const max = Math.max(...bars.map((bar) => bar.value));
	const focus = useEase(T.focus, T.focus + 0.6);
	const shrink = useEase(T.callout - 0.2, T.callout + 0.5);
	const axis = useEase(T.chart + 0.2, T.chart + 0.9);
	const plotWidth = interpolate(shrink, [0, 1], [1664, 960]);
	const slot = plotWidth / bars.length;
	const barWidth = slot / 1.6;

	const target = bars[highlightIndex];
	const previous = highlightIndex > 0 ? bars[highlightIndex - 1] : null;
	const change = previous
		? Math.round(((target.value - previous.value) / previous.value) * 100)
		: 0;
	const note = previous
		? `${previous.label}보다 ${Math.abs(change)}% ${change >= 0 ? '증가' : '감소'}`
		: null;

	return (
		<>
			<AbsoluteFill
				style={{
					backgroundColor: BG,
					color: '#fff',
					fontFamily: FONT,
					wordBreak: 'keep-all',
				}}
			>
				<TitleMotion>
					<Interactive.Div
						name="제목"
						style={{
							color: '#ffffff',
							fontSize: 164,
							fontWeight: 900,
							lineHeight: 1.2,
							letterSpacing: -6,
						}}
					>
						월별 신규 구독자 수
					</Interactive.Div>
					<Interactive.Div
						name="부제"
						style={{
							marginTop: 14,
							color: '#C9C2EE',
							fontSize: 74,
							fontWeight: 700,
						}}
					>
						단위: 명 · 2026년
					</Interactive.Div>
				</TitleMotion>
				<Sequence name="막대 차트" from={0} layout="none">
					{bars.map((bar, i) => (
						<Bar
							key={bar.label}
							label={bar.label}
							value={bar.value}
							previous={i > 0 ? bars[i - 1].value : null}
							max={max}
							x={LEFT + slot * i + (slot - barWidth) / 2}
							width={barWidth}
							start={T.chart + 0.7 + i * 0.8}
							focus={focus}
							highlight={i === highlightIndex}
						/>
					))}
					<div
						style={{
							position: 'absolute',
							left: LEFT,
							top: BASELINE,
							width: plotWidth * axis,
							height: 4,
							backgroundColor: MUTED,
						}}
					/>
				</Sequence>
				<Sequence
					name="핵심 수치"
					layout="none"
					from={at(T.callout + 0.2)}
					durationInFrames={durationInFrames - at(T.callout + 0.2)}
				>
					<Callout
						label={target.label}
						value={target.value}
						from={previous ? previous.value : 0}
						unit={unit}
						note={note}
					/>
				</Sequence>
				<Interactive.Div
					name="출처"
					style={{
						position: 'absolute',
						right: 128,
						bottom: 44,
						color: '#C9C2EE',
						fontSize: 28,
						fontWeight: 500,
					}}
				>
					출처 · 자체 집계 (예시 데이터)
				</Interactive.Div>
			</AbsoluteFill>
			<CanvasImage
				src={staticFile('귀여운괴물.png')}
				style={{
					position: 'absolute',
					width: 330,
					height: 334,
					translate: '1502.6px 75.5px'
				}}
			/>
		</>
	);
};
