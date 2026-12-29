// remocn의 "Orbit Lock" 움직임을 참고해, 금빛 구슬이 제품명 글자로 모이도록 새로 만든 오프닝
// https://remocn.dev/docs/logo-stings/orbit-lock
import React from 'react';
import {
	AbsoluteFill,
	Easing,
	Interactive,
	interpolate,
	interpolateColors,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';

export type OrbitLockOpeningProps = {
	readonly brand: string;
	readonly name: readonly string[];
};

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const RINGS = 3;
const TILT = (64 * Math.PI) / 180;
const TURNS = 1.7;
const OUTER = 430;
const INNER = 46;
const ORB = 21;
const TRAIL = 26;
// 구슬이 가운데로 모이는 순간과 글자 자리에 닿기까지 걸리는 시간(초)
const IMPACT = 1.6;
const FLY = 0.5;
const STAGGER = 0.035;

const charWidth = (c: string) => (c === ' ' ? 0.3 : c.charCodeAt(0) < 0x2000 ? 0.62 : 0.9);
const lineWidth = (line: string) => [...line].reduce((sum, c) => sum + charWidth(c), 0);

type Letter = {readonly char: string; readonly x: number; readonly y: number};

const layout = (name: readonly string[], cx: number, cy: number) => {
	const half = Math.ceil(name.length / 2);
	const lines = [name.slice(0, half).join(' '), name.slice(half).join(' ')].filter(Boolean);
	const size = Math.min(190, 1560 / Math.max(1, ...lines.map(lineWidth)));
	const letters: Letter[] = [];
	lines.forEach((line, row) => {
		let x = cx - (lineWidth(line) * size) / 2;
		for (const char of line) {
			const w = charWidth(char) * size;
			if (char !== ' ') {
				letters.push({char, x: x + w / 2, y: cy + (row - (lines.length - 1) / 2) * size * 1.25});
			}
			x += w;
		}
	});
	return {letters, size, top: cy - (lines.length * size * 1.25) / 2};
};

const orbitAt = (sec: number, i: number, count: number) => {
	const p = Math.min(1, Math.max(0, sec / IMPACT));
	const r = INNER * (1 - p) + (OUTER - INNER) * (1 - Easing.in(Easing.cubic)(p));
	const theta = (i / count) * Math.PI * 2 + Math.PI * 2 * (TURNS * Easing.in(Easing.quad)(p) + 0.25 * p);
	const plane = ((i % RINGS) / RINGS) * Math.PI + Math.PI / 9;
	const lx = r * Math.cos(theta);
	const ly = r * Math.sin(theta) * Math.cos(TILT);
	return {
		x: lx * Math.cos(plane) - ly * Math.sin(plane),
		y: lx * Math.sin(plane) + ly * Math.cos(plane),
		z: Math.sin(theta) * (r / OUTER),
	};
};

export const OrbitLockOpening: React.FC<OrbitLockOpeningProps> = ({brand, name}) => {
	const frame = useCurrentFrame();
	const {fps, width, height, durationInFrames: d} = useVideoConfig();
	const t = frame / fps;
	const cx = width / 2;
	const cy = height / 2 + 30;
	const {letters, size, top} = layout(name, cx, cy);
	const count = letters.length;
	const leave = (i: number) => IMPACT + i * STAGGER;

	const orbAt = (sec: number, i: number) => {
		if (sec < IMPACT) {
			return orbitAt(sec, i, count);
		}
		const q = interpolate(sec, [leave(i), leave(i) + FLY], [0, 1], {
			...CLAMP,
			easing: Easing.out(Easing.cubic),
		});
		const arc = Math.sin(q * Math.PI) * 70 * (i % 2 ? 1 : -1);
		return {x: (letters[i].x - cx) * q, y: (letters[i].y - cy) * q + arc, z: 0};
	};

	const gather = interpolate(t, [0, IMPACT], [0, 1], CLAMP);
	const orbitR = INNER + (OUTER - INNER) * (1 - Easing.in(Easing.cubic)(gather));
	const core =
		t < IMPACT
			? 34 + 40 * gather ** 4
			: interpolate(t, [IMPACT, IMPACT + 0.08, IMPACT + 0.45], [74, 120, 0], CLAMP);
	const ring = interpolate(t, [IMPACT, IMPACT + 0.75], [0, 1], {...CLAMP, easing: Easing.out(Easing.cubic)});
	const done = leave(count - 1) + FLY;
	const shine = interpolate(t, [done + 0.1, done + 0.9], [-20, 120], CLAMP);
	const brandIn = interpolate(t, [done - 0.1, done + 0.3], [0, 1], {...CLAMP, easing: Easing.out(Easing.cubic)});

	// 본편 글자와 겹치지 않게 글자가 먼저 사라진다
	const textOut = interpolate(frame, [d - 21, d - 12], [1, 0], CLAMP);

	const orbs = letters.map((_, i) => ({i, z: orbAt(t, i).z}));
	const drawOrb = ({i, z}: {readonly i: number; readonly z: number}) => {
		const landed = interpolate(t, [leave(i) + FLY - 0.12, leave(i) + FLY + 0.06], [1, 0], CLAMP);
		if (landed <= 0) {
			return null;
		}
		const r = ORB * (1 + 0.3 * z) * (0.75 + ((i * 0.618) % 1) * 0.5) * landed;
		return (
			<g key={i}>
				{Array.from({length: TRAIL}, (_u, k) => {
					const back = t - (TRAIL - k) * 0.005;
					const p = orbAt(Math.max(0, back), i);
					return back <= 0 ? null : (
						<circle
							key={k}
							cx={cx + p.x}
							cy={cy + p.y}
							r={r * (0.25 + (0.6 * k) / TRAIL)}
							fill="#E2B867"
							opacity={0.02 + (0.12 * k) / TRAIL}
						/>
					);
				})}
				<circle cx={cx + orbAt(t, i).x} cy={cy + orbAt(t, i).y} r={r} fill="url(#opening-orb)" />
			</g>
		);
	};

	return (
		<AbsoluteFill
			style={{
				background: 'radial-gradient(circle at 50% 52%, #6B3713, #2B140A 46%, #160804)',
				opacity: interpolate(frame, [d - 12, d - 1], [1, 0], CLAMP),
			}}
		>
			<svg width={width} height={height} style={{position: 'absolute'}}>
				<defs>
					<radialGradient id="opening-orb" cx="0.35" cy="0.3" r="0.8">
						<stop offset="0" stopColor="#FFF9E6" />
						<stop offset="0.35" stopColor="#F0CB7C" />
						<stop offset="1" stopColor="#9A6420" />
					</radialGradient>
					<radialGradient id="opening-glow">
						<stop offset="0" stopColor="#FFE7AE" stopOpacity="0.75" />
						<stop offset="1" stopColor="#FFE7AE" stopOpacity="0" />
					</radialGradient>
				</defs>
				{Array.from({length: RINGS}, (_, i) => (
					<ellipse
						key={i}
						cx={cx}
						cy={cy}
						rx={orbitR}
						ry={orbitR * Math.cos(TILT)}
						transform={`rotate(${(i / RINGS) * 180 + 20} ${cx} ${cy})`}
						fill="none"
						stroke="#E2B867"
						strokeWidth={2}
						opacity={interpolate(t, [IMPACT - 0.2, IMPACT], [0.3, 0], CLAMP)}
					/>
				))}
				{orbs.filter((o) => o.z < 0).map(drawOrb)}
				<circle cx={cx} cy={cy} r={core * 3.4} fill="url(#opening-glow)" />
				<circle cx={cx} cy={cy} r={core} fill="url(#opening-orb)" />
				{ring > 0 && ring < 1 ? (
					<circle
						cx={cx}
						cy={cy}
						r={50 + ring * 760}
						fill="none"
						stroke="#FFE7AE"
						strokeWidth={Math.max(1, 30 * (1 - ring))}
						opacity={1 - ring}
					/>
				) : null}
				{orbs.filter((o) => o.z >= 0).map(drawOrb)}
			</svg>
			<Interactive.Div
				name="오프닝 브랜드"
				style={{
					position: 'absolute',
					top: top - 110,
					width: '100%',
					textAlign: 'center',
					fontSize: 58,
					fontWeight: 700,
					letterSpacing: 6,
					color: '#F6E3B8',
					opacity: brandIn * textOut,
					translate: `0px ${(1 - brandIn) * 24}px`,
				}}
			>
				{brand}
			</Interactive.Div>
			<Interactive.Div name="오프닝 제품명" style={{position: 'absolute', inset: 0, opacity: textOut}}>
				{letters.map((letter, i) => {
					const land = Math.round((leave(i) + FLY - 0.1) * fps);
					const pop = frame < land ? 0 : spring({frame: frame - land, fps, config: {damping: 12, stiffness: 170, mass: 0.7}});
					const near = Math.max(0, 1 - Math.abs((letter.x / width) * 100 - shine) / 12);
					const fresh = interpolate(frame, [land, land + 14], [1, 0], CLAMP);
					return (
						<div
							key={i}
							style={{
								position: 'absolute',
								left: letter.x - size,
								top: letter.y - size * 0.75,
								width: size * 2,
								lineHeight: `${size * 1.5}px`,
								textAlign: 'center',
								fontSize: size,
								fontWeight: 900,
								color: interpolateColors(Math.max(near, fresh), [0, 1], ['#EBC479', '#FFFBEF']),
								textShadow: `0 0 ${20 + 40 * fresh}px rgba(255,214,130,${0.25 + 0.55 * fresh}), 0 6px 18px rgba(0,0,0,.35)`,
								opacity: interpolate(frame, [land, land + 3], [0, 1], CLAMP),
								scale: String(0.4 + 0.6 * pop),
							}}
						>
							{letter.char}
						</div>
					);
				})}
			</Interactive.Div>
		</AbsoluteFill>
	);
};
