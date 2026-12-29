import React from 'react';
import {
	AbsoluteFill,
	Sequence,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';

type Word = {readonly text: string; readonly start: number; readonly end: number};

export type ReelsCaptionProps = {
	readonly hookTop: string;
	readonly hookAccent: string;
	readonly hookRest: string;
	readonly hookBottom: string;
	// 초 단위. 단어를 하나씩 크게 보여주는 구간
	readonly solo: readonly Word[];
	// 초 단위. 문장 전체에서 강조가 옮겨 가는 구간
	readonly line: readonly Word[];
	readonly cta: string;
};

const BLUE = '#1736C8';
const DEEP = '#0F2596';
const INK = '#0E1A2B';
const YELLOW = '#FFD43B';
const FONT = '"Noto Sans KR", "Malgun Gothic", sans-serif';
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// 장면이 바뀌는 시각(초)
const CUT = {body: 3, cta: 13} as const;

// 위 220px, 아래 320px은 앱 버튼에 가리므로 비워 둔다
const Safe: React.FC<{readonly children: React.ReactNode}> = ({children}) => (
	<div
		style={{
			position: 'absolute',
			top: 220,
			bottom: 320,
			left: 72,
			right: 72,
			display: 'flex',
			flexDirection: 'column',
			alignItems: 'center',
			justifyContent: 'center',
			whiteSpace: 'nowrap',
		}}
	>
		{children}
	</div>
);

// 3초 동안 한 바퀴 도는 타이머
const Timer: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const r = 440;
	const len = 2 * Math.PI * r;
	const p = interpolate(frame, [0, CUT.body * fps - 1], [0, 1], CLAMP);
	return (
		<svg
			width={1080}
			height={1920}
			style={{position: 'absolute', left: 0, top: 0}}
		>
			<circle cx={540} cy={910} r={r} fill={DEEP} />
			<circle
				cx={540}
				cy={910}
				r={r}
				fill="none"
				stroke={YELLOW}
				strokeWidth={22}
				strokeDasharray={len}
				strokeDashoffset={-len * p}
				transform="rotate(-90 540 910)"
			/>
		</svg>
	);
};

const Hook: React.FC<
	Pick<ReelsCaptionProps, 'hookTop' | 'hookAccent' | 'hookRest' | 'hookBottom'>
> = ({hookTop, hookAccent, hookRest, hookBottom}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	// 1초마다 "3초"가 한 번씩 튄다
	const beat = spring({frame: frame % fps, fps, config: {damping: 11}});
	const bump = interpolate(beat, [0, 1], [1.14, 1]);
	return (
		<>
			<Timer />
			<Safe>
				<div style={{fontSize: 104, fontWeight: 900, lineHeight: 1.2}}>
					{hookTop}
				</div>
				<div
					style={{
						display: 'flex',
						alignItems: 'baseline',
						fontWeight: 900,
						lineHeight: 1.15,
						margin: '6px 0',
					}}
				>
					<span
						style={{
							fontSize: 250,
							letterSpacing: -8,
							color: YELLOW,
							scale: String(bump),
							transformOrigin: '50% 70%',
						}}
					>
						{hookAccent}
					</span>
					<span style={{fontSize: 130, marginLeft: 14}}>{hookRest}</span>
				</div>
				<div style={{fontSize: 130, fontWeight: 900, lineHeight: 1.2}}>
					{hookBottom}
				</div>
			</Safe>
		</>
	);
};

const Solo: React.FC<{readonly text: string}> = ({text}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const pop = spring({frame: frame + 2, fps, config: {damping: 12}});
	const drift = interpolate(frame, [0, 60], [0, 0.04]);
	// 글자 수에 맞춰 화면 폭을 채운다
	const size = Math.min(270, 820 / text.length);
	return (
		<Safe>
			<div
				style={{
					fontSize: size,
					fontWeight: 900,
					lineHeight: 1.25,
					letterSpacing: -4,
					color: INK,
					backgroundColor: YELLOW,
					borderRadius: 28,
					padding: '18px 40px 26px',
					scale: String(interpolate(pop, [0, 1], [0.7, 1]) + drift),
				}}
			>
				{text}
			</div>
		</Safe>
	);
};

const Line: React.FC<{
	readonly words: readonly Word[];
	readonly sceneStart: number;
}> = ({words, sceneStart}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const now = Math.round(sceneStart * fps) + frame;
	const word = (w: Word, i: number) => {
		const from = Math.round(w.start * fps);
		const on = now >= from && now < Math.round(w.end * fps);
		const pop = spring({frame: now - from, fps, config: {damping: 12}});
		return (
			<span
				key={i}
				style={{
					fontSize: 138,
					fontWeight: 900,
					lineHeight: 1.25,
					letterSpacing: -3,
					borderRadius: 20,
					padding: '4px 22px 12px',
					color: on ? INK : '#FFFFFF',
					backgroundColor: on ? YELLOW : 'transparent',
					scale: String(on ? interpolate(pop, [0, 1], [0.9, 1.06]) : 1),
				}}
			>
				{w.text}
			</span>
		);
	};
	const last = words.length - 1;
	return (
		<Safe>
			<div style={{display: 'flex', gap: 8}}>
				{words.slice(0, last).map(word)}
			</div>
			<div style={{display: 'flex', marginTop: 28}}>
				{word(words[last], last)}
			</div>
		</Safe>
	);
};

const Cta: React.FC<{readonly text: string}> = ({text}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const enter = spring({frame: frame + 3, fps, config: {damping: 13}});
	const beat = spring({frame: frame % 30, fps, config: {damping: 10}});
	const pulse = frame < 30 ? 1 : interpolate(beat, [0, 1], [1.08, 1]);
	const fill = interpolate(frame, [8, 24], [0, 1], CLAMP);
	const mark = 'M20 10H180V250L100 190L20 250Z';
	return (
		<Safe>
			<svg width={200} height={260} style={{marginBottom: 70}}>
				<defs>
					<clipPath id="reel-save">
						<rect x={0} y={260 * (1 - fill)} width={200} height={260} />
					</clipPath>
				</defs>
				<path d={mark} fill={YELLOW} clipPath="url(#reel-save)" />
				<path
					d={mark}
					fill="none"
					stroke={YELLOW}
					strokeWidth={14}
					strokeLinejoin="round"
				/>
			</svg>
			<div
				style={{
					fontSize: 108,
					fontWeight: 900,
					lineHeight: 1.2,
					letterSpacing: -2,
					color: INK,
					backgroundColor: YELLOW,
					borderRadius: 999,
					padding: '38px 84px 46px',
					scale: String(interpolate(enter, [0, 1], [0.7, 1]) * pulse),
				}}
			>
				{text}
			</div>
		</Safe>
	);
};

export const ReelsCaption: React.FC<ReelsCaptionProps> = ({
	solo,
	line,
	cta,
	...hook
}) => {
	const {fps, durationInFrames} = useVideoConfig();
	const at = (s: number) => Math.round(s * fps);
	const lineStart = solo[solo.length - 1].end;
	return (
		<AbsoluteFill
			style={{backgroundColor: BLUE, color: '#FFFFFF', fontFamily: FONT}}
		>
			<Sequence name="후킹" durationInFrames={at(CUT.body)}>
				<Hook {...hook} />
			</Sequence>
			{solo.map((w) => (
				<Sequence
					key={w.start}
					name={w.text}
					from={at(w.start)}
					durationInFrames={at(w.end) - at(w.start)}
				>
					<Solo text={w.text} />
				</Sequence>
			))}
			<Sequence
				name="문장 자막"
				from={at(lineStart)}
				durationInFrames={at(CUT.cta) - at(lineStart)}
			>
				<Line words={line} sceneStart={lineStart} />
			</Sequence>
			<Sequence
				name="저장 · 팔로우"
				from={at(CUT.cta)}
				durationInFrames={durationInFrames - at(CUT.cta)}
			>
				<Cta text={cta} />
			</Sequence>
		</AbsoluteFill>
	);
};
