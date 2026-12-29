import {evolvePath, getLength, getPointAtLength} from '@remotion/paths';
import React, {useMemo} from 'react';
import {
	AbsoluteFill,
	Easing,
	Img,
	Sequence,
	interpolate,
	spring,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';

type Point = {readonly x: number; readonly y: number};

export type MapStoryProps = {
	readonly mapFile: string;
	readonly mapCredit: string;
	readonly startLabel: string;
	readonly endLabel: string;
	readonly midLabel: string;
	readonly distanceKm: number;
	readonly duration: string;
	// 1920×1080 화면 기준 좌표
	readonly route: readonly (readonly number[])[];
};

const INK = '#12233D';
const BLUE = '#1F4BE0';
const RED = '#DB3B2F';
const YELLOW = '#FFCF33';
const FONT = '"Noto Sans KR", "Malgun Gothic", sans-serif';
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const W = 1920;
const H = 1080;
const ZOOM = 2;

// 장면 시각(초)
const T = {pin: 3, zoomEnd: 5.2, draw: 5.5, arrive: 13, zoomOut: 14.2, outro: 15.4} as const;

const clamp = (v: number, min: number, max: number) =>
	Math.min(max, Math.max(min, v));

export const Pin: React.FC<{
	readonly at: Point;
	readonly color: string;
	readonly delay: number;
	readonly label: string;
	readonly sub?: string;
}> = ({at, color, delay, label, sub}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const drop = spring({frame: frame - delay, fps, config: {damping: 13}});
	const bubble = spring({
		frame: frame - delay - 9,
		fps,
		config: {damping: 200},
		durationInFrames: 14,
	});
	if (frame < delay) {
		return null;
	}

	return (
		<div style={{position: 'absolute', left: at.x, top: at.y}}>
			<svg
				width={84}
				height={104}
				viewBox="0 0 84 104"
				style={{
					position: 'absolute',
					left: -42,
					top: -102,
					overflow: 'visible',
					translate: `0 ${(1 - drop) * -80}px`,
					opacity: Math.min(1, drop * 2),
				}}
			>
				<path
					d="M42 102C42 102 80 64 80 40A38 38 0 0 0 4 40C4 64 42 102 42 102Z"
					fill={color}
					stroke="#fff"
					strokeWidth={6}
				/>
				<circle cx={42} cy={40} r={14} fill="#fff" />
			</svg>
			<div
				style={{
					position: 'absolute',
					left: 0,
					top: -132,
					translate: '-50% -100%',
				}}
			>
				<div
					style={{
						position: 'relative',
						padding: '16px 32px 20px',
						borderRadius: 14,
						backgroundColor: '#fff',
						boxShadow: '0 6px 20px rgba(18, 35, 61, 0.28)',
						color: INK,
						textAlign: 'center',
						whiteSpace: 'nowrap',
						fontSize: 44,
						fontWeight: 900,
						lineHeight: 1.3,
						opacity: bubble,
						scale: 0.8 + 0.2 * bubble,
						transformOrigin: '50% 100%',
					}}
				>
					{label}
					{sub ? (
						<div style={{fontSize: 34, fontWeight: 700, color: '#4B5D78'}}>{sub}</div>
					) : null}
					<div
						style={{
							position: 'absolute',
							left: '50%',
							bottom: -17,
							marginLeft: -16,
							borderLeft: '16px solid transparent',
							borderRight: '16px solid transparent',
							borderTop: '18px solid #fff',
						}}
					/>
				</div>
			</div>
		</div>
	);
};

export const Panel: React.FC<{
	readonly fadeOut: boolean;
	readonly children: React.ReactNode;
}> = ({fadeOut, children}) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const p = spring({frame, fps, config: {damping: 200}, durationInFrames: 18});
	const out = fadeOut
		? interpolate(
				frame,
				[durationInFrames - 9, durationInFrames - 1],
				[1, 0],
				CLAMP,
			)
		: 1;
	return (
		<div
			style={{
				position: 'absolute',
				left: 96,
				bottom: 84,
				padding: '26px 52px 34px',
				borderRadius: 16,
				backgroundColor: INK,
				color: '#fff',
				fontWeight: 900,
				lineHeight: 1.25,
				whiteSpace: 'nowrap',
				fontVariantNumeric: 'tabular-nums',
				opacity: p * out,
				translate: `0 ${(1 - p) * 32}px`,
			}}
		>
			{children}
		</div>
	);
};

export const Distance: React.FC<{
	readonly progress: number;
	readonly total: number;
}> = ({progress, total}) => (
	<span style={{fontSize: 72}}>
		<span style={{color: YELLOW}}>{(progress * total).toFixed(1)}</span>
		<span style={{fontSize: 48}}> / {total}km</span>
	</span>
);

export const MapStory: React.FC<MapStoryProps> = ({
	mapFile,
	mapCredit,
	startLabel,
	endLabel,
	midLabel,
	distanceKm,
	duration,
	route,
}) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const t = frame / fps;
	const at = (sec: number) => Math.round(sec * fps);
	const ease = {...CLAMP, easing: Easing.inOut(Easing.cubic)};

	const {d, length} = useMemo(() => {
		const path = route
			.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x} ${y}`)
			.join(' ');
		return {d: path, length: getLength(path)};
	}, [route]);
	const pointAt = (p: number): Point => {
		const pt = getPointAtLength(d, clamp(p, 0, 1) * length * 0.9999);
		return {x: pt?.x ?? 0, y: pt?.y ?? 0};
	};

	const progress = interpolate(t, [T.draw, T.arrive], [0, 1], {
		...CLAMP,
		easing: Easing.inOut(Easing.quad),
	});
	const marker = pointAt(progress);

	// 앞뒤 경로를 평균 내어, 골목을 꺾을 때 카메라가 흔들리지 않게 한다.
	const samples = Array.from({length: 13}, (_, i) =>
		pointAt(progress + (i - 6) * 0.015),
	);
	const focus = {
		x: samples.reduce((sum, p) => sum + p.x, 0) / samples.length,
		y: samples.reduce((sum, p) => sum + p.y, 0) / samples.length,
	};
	const near = interpolate(
		t,
		[T.pin, T.zoomEnd, T.zoomOut, T.outro],
		[0, 1, 1, 0],
		ease,
	);
	const intro = interpolate(t, [0, T.pin], [1.06, 1], {
		...CLAMP,
		easing: Easing.out(Easing.cubic),
	});
	const scale = intro * ZOOM ** near;
	const center = {
		x: clamp(W / 2 + (focus.x - W / 2) * near, W / 2 / scale, W - W / 2 / scale),
		y: clamp(H / 2 + (focus.y - H / 2) * near, H / 2 / scale, H - H / 2 / scale),
	};
	const toScreen = (p: Point): Point => ({
		x: (p.x - center.x) * scale + W / 2,
		y: (p.y - center.y) * scale + H / 2,
	});
	const transform = `translate(${W / 2 - center.x * scale}px, ${H / 2 - center.y * scale}px) scale(${scale})`;

	// 표시가 경로의 절반을 지나는 순간 중간 핀이 떨어진다.
	const midDelay = at((T.draw + T.arrive) / 2);
	const drawn = evolvePath(progress, d);
	const screenMarker = toScreen(marker);

	return (
		<AbsoluteFill
			style={{backgroundColor: '#F3EFEA', fontFamily: FONT, overflow: 'hidden'}}
		>
			<div
				style={{
					position: 'absolute',
					width: W,
					height: H,
					transform,
					transformOrigin: '0 0',
				}}
			>
				<Img
					src={staticFile(mapFile)}
					style={{width: W, height: H, display: 'block', filter: 'saturate(0.8)'}}
				/>
				{progress > 0 ? (
					<svg
						width={W}
						height={H}
						style={{position: 'absolute', left: 0, top: 0}}
					>
						{[
							{color: '#fff', width: 22},
							{color: BLUE, width: 13},
						].map((line) => (
							<path
								key={line.color}
								d={d}
								fill="none"
								stroke={line.color}
								strokeWidth={line.width / scale}
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeDasharray={drawn.strokeDasharray}
								strokeDashoffset={drawn.strokeDashoffset}
							/>
						))}
					</svg>
				) : null}
			</div>

			<Pin
				at={toScreen(pointAt(0))}
				color={BLUE}
				delay={at(T.pin + 0.2)}
				label={`출발 · ${startLabel}`}
			/>
			<Pin
				at={toScreen(pointAt(0.5))}
				color="#B87900"
				delay={midDelay}
				label={midLabel}
				sub={`${(distanceKm / 2).toFixed(1)}km`}
			/>
			{progress > 0 && progress < 1 ? (
				<div
					style={{
						position: 'absolute',
						left: screenMarker.x - 24,
						top: screenMarker.y - 24,
						width: 48,
						height: 48,
						boxSizing: 'border-box',
						borderRadius: '50%',
						backgroundColor: YELLOW,
						border: `7px solid ${INK}`,
					}}
				/>
			) : null}
			<Pin
				at={toScreen(pointAt(1))}
				color={RED}
				delay={at(T.arrive)}
				label={`도착 · ${endLabel}`}
			/>

			<Sequence name="제목" layout="none" durationInFrames={at(T.pin + 0.3)}>
				<Panel fadeOut>
					<span style={{fontSize: 100, letterSpacing: -3}}>
						{startLabel} → {endLabel}
					</span>
				</Panel>
			</Sequence>
			<Sequence
				name="이동 거리"
				layout="none"
				from={at(T.draw)}
				durationInFrames={at(T.outro - T.draw)}
			>
				<Panel fadeOut>
					<Distance progress={progress} total={distanceKm} />
				</Panel>
			</Sequence>
			<Sequence
				name="총 거리와 시간"
				layout="none"
				from={at(T.outro)}
				durationInFrames={durationInFrames - at(T.outro)}
			>
				<Panel fadeOut={false}>
					<span style={{fontSize: 100, letterSpacing: -3}}>
						총 <span style={{color: YELLOW}}>{distanceKm}km</span> · {duration}
					</span>
				</Panel>
			</Sequence>

			<div
				style={{
					position: 'absolute',
					right: 0,
					bottom: 0,
					padding: '6px 14px 8px',
					backgroundColor: 'rgba(255, 255, 255, 0.88)',
					color: INK,
					fontSize: 22,
					fontWeight: 500,
				}}
			>
				{mapCredit}
			</div>
		</AbsoluteFill>
	);
};
