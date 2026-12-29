import React from 'react';
import {
	AbsoluteFill,
	Easing,
	Sequence,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
	Marker,
} from 'remotion';

export type NewsStat = {
	readonly value: number;
	readonly prefix?: string;
	readonly unit: string;
	readonly label: string;
};

export type NewsBriefProps = {
	readonly title: string;
	readonly periodLabel: string;
	readonly headline: string;
	readonly headlineAccent: string;
	readonly sub: string;
	readonly stats: readonly NewsStat[];
	readonly points: readonly string[];
	readonly growthPercent: number;
	readonly sources: readonly string[];
};

const NAVY = '#0B1526';
const PANEL = '#15253F';
const RED = '#E0423A';
const MUTED = '#B8C8E6';
const FONT = '"Noto Sans KR", "Malgun Gothic", sans-serif';
const MARGIN = 128;
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const useEnter = (delaySec: number, durationSec = 0.7) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	return spring({
		frame: frame - Math.round(delaySec * fps),
		fps,
		config: {damping: 200},
		durationInFrames: Math.round(durationSec * fps),
	});
};

const Rise: React.FC<{
	readonly delay?: number;
	readonly style?: React.CSSProperties;
	readonly children: React.ReactNode;
}> = ({delay = 0, style, children}) => {
	const p = useEnter(delay);
	return (
		<div style={{...style, opacity: p, translate: `0 ${(1 - p) * 40}px`}}>
			{children}
		</div>
	);
};

// 장면이 끝날 때 짧게 사라져 다음 장면과 글자가 겹치지 않는다.
const Scene: React.FC<{
	readonly fadeOutFrames?: number;
	readonly style?: React.CSSProperties;
	readonly children: React.ReactNode;
}> = ({fadeOutFrames = 8, style, children}) => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const opacity = interpolate(
		frame,
		[durationInFrames - 1 - fadeOutFrames, durationInFrames - 1],
		[1, 0],
		CLAMP,
	);
	return (
		<AbsoluteFill
			style={{
				padding: `96px ${MARGIN}px 200px`,
				justifyContent: 'center',
				...style,
				opacity,
			}}
		>
			{children}
		</AbsoluteFill>
	);
};

const Opening: React.FC<NewsBriefProps> = ({title, periodLabel}) => {
	const bar = useEnter(0, 0.6);
	return (
		<Scene style={{paddingBottom: 96}}>
			<div
				style={{
					width: 1664 * bar,
					height: 12,
					backgroundColor: RED,
					marginBottom: 56,
				}}
			/>
			<Rise delay={0.15}>
				<span
					style={{
						display: 'inline-block',
						backgroundColor: RED,
						padding: '6px 26px 10px',
						fontSize: 48,
						fontWeight: 900,
						letterSpacing: 3,
					}}
				>
					BREAKING
				</span>
			</Rise>
			<Rise
				delay={0.3}
				style={{marginTop: 20, fontSize: 210, fontWeight: 900, lineHeight: 1.2, letterSpacing: -6}}
			>
				{title}
			</Rise>
			<Rise
				delay={0.5}
				style={{marginTop: 28, fontSize: 52, fontWeight: 700, color: MUTED}}
			>
				{periodLabel}
			</Rise>
		</Scene>
	);
};

const HeadlineScene: React.FC<NewsBriefProps> = ({
	headline,
	headlineAccent,
	sub,
}) => {
	const wipe = useEnter(0.7, 0.6);
	return (
		<Scene>
			<Rise
				style={{fontSize: 168, fontWeight: 900, lineHeight: 1.2, letterSpacing: -5}}
			>
				{headline}
			</Rise>
			<div
				style={{
					alignSelf: 'flex-start',
					marginTop: 12,
					padding: '4px 40px 16px',
					backgroundColor: RED,
					clipPath: `inset(0 ${(1 - wipe) * 100}% 0 0)`,
					fontSize: 168,
					fontWeight: 900,
					lineHeight: 1.2,
					letterSpacing: -5,
				}}
			>
				{headlineAccent}
			</div>
			<Rise
				delay={1.5}
				style={{marginTop: 56, fontSize: 60, fontWeight: 700, color: MUTED}}
			>
				{sub}
			</Rise>
		</Scene>
	);
};

const CountUp: React.FC<{
	readonly value: number;
	readonly delay: number;
}> = ({value, delay}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const n = interpolate(frame, [delay * fps, (delay + 1.1) * fps], [0, value], {
		...CLAMP,
		easing: Easing.out(Easing.cubic),
	});
	return <>{Math.round(n).toLocaleString('ko-KR')}</>;
};

const StatScene: React.FC<NewsBriefProps> = ({stats}) => (
	<Scene>
		<Rise style={{fontSize: 64, fontWeight: 900, marginBottom: 48}}>
			핵심 수치
		</Rise>
		<div style={{display: 'flex', gap: 36}}>
			{stats.map((stat, i) => {
				const delay = 0.3 + i * 0.35;
				return (
					<Rise
						key={stat.label}
						delay={delay}
						style={{
							flex: 1,
							boxSizing: 'border-box',
							height: 440,
							padding: '44px 48px',
							display: 'flex',
							flexDirection: 'column',
							justifyContent: 'space-between',
							backgroundColor: i === 0 ? RED : PANEL,
							borderRadius: 12,
						}}
					>
						<div
							style={{
								fontSize: 42,
								fontWeight: 700,
								color: i === 0 ? '#fff' : MUTED,
							}}
						>
							{stat.label}
						</div>
						<div
							style={{
								whiteSpace: 'nowrap',
								fontWeight: 900,
								fontVariantNumeric: 'tabular-nums',
							}}
						>
							<span style={{fontSize: 190, lineHeight: 1, letterSpacing: -6}}>
								{stat.prefix}
								<CountUp value={stat.value} delay={delay + 0.1} />
							</span>
							<span style={{fontSize: 60, marginLeft: 16}}>{stat.unit}</span>
						</div>
					</Rise>
				);
			})}
		</div>
	</Scene>
);

const IndexBar: React.FC<{
	readonly label: string;
	readonly value: number;
	readonly color: string;
	readonly delay: number;
}> = ({label, value, color, delay}) => {
	const p = useEnter(delay, 1);
	return (
		<div style={{width: 200, textAlign: 'center'}}>
			<div style={{fontSize: 60, fontWeight: 900, opacity: p}}>{value}</div>
			<div style={{height: value * 3.4 * p, marginTop: 8, backgroundColor: color}} />
			<div style={{marginTop: 18, fontSize: 36, fontWeight: 700}}>{label}</div>
		</div>
	);
};

const PointsScene: React.FC<NewsBriefProps> = ({points, growthPercent}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const stepSec = 1.5;
	return (
		<Scene>
			<div style={{display: 'flex', alignItems: 'center', gap: 80}}>
				<div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 52}}>
					{points.map((point, i) => {
						const start = 0.2 + i * stepSec;
						const isLast = i === points.length - 1;
						const dim = isLast
							? 1
							: interpolate(
									frame,
									[(start + stepSec) * fps, (start + stepSec + 0.4) * fps],
									[1, 0.55],
									CLAMP,
								);
						return (
							<Rise key={point} delay={start}>
								<div
									style={{
										opacity: dim,
										fontSize: 68,
										fontWeight: 900,
										lineHeight: 1.3,
										letterSpacing: -1,
									}}
								>
									{point}
								</div>
							</Rise>
						);
					})}
				</div>
				<div style={{width: 520}}>
					<div
						style={{
							display: 'flex',
							alignItems: 'flex-end',
							justifyContent: 'center',
							gap: 56,
							height: 590,
						}}
					>
						<IndexBar label="전년" value={100} color="#4A5F85" delay={0.4} />
						<IndexBar
							label="올해"
							value={100 + growthPercent}
							color={RED}
							delay={1.7}
						/>
					</div>
					<div
						style={{
							marginTop: 20,
							textAlign: 'center',
							fontSize: 30,
							fontWeight: 700,
							color: MUTED,
						}}
					>
						전년을 100으로 본 수출액
					</div>
				</div>
			</div>
		</Scene>
	);
};

const SourceScene: React.FC<NewsBriefProps> = ({
	headline,
	headlineAccent,
	sources,
	periodLabel,
}) => {
	const bar = useEnter(0, 0.6);
	return (
		<Scene fadeOutFrames={12} style={{paddingBottom: 96}}>
			<Rise style={{fontSize: 96, fontWeight: 900, letterSpacing: -2}}>
				{headline} {headlineAccent}
			</Rise>
			<div
				style={{
					width: 1664 * bar,
					height: 8,
					backgroundColor: RED,
					margin: '48px 0 52px',
				}}
			/>
			<Rise delay={0.3} style={{fontSize: 60, fontWeight: 700}}>
				출처 · {sources.join(' · ')}
			</Rise>
			<Rise
				delay={0.45}
				style={{marginTop: 16, fontSize: 40, fontWeight: 700, color: MUTED}}
			>
				{periodLabel}
			</Rise>
		</Scene>
	);
};

const LowerThird: React.FC<NewsBriefProps> = ({
	title,
	headline,
	headlineAccent,
	sources,
}) => {
	const p = useEnter(0.2);
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const out = interpolate(
		frame,
		[durationInFrames - 9, durationInFrames - 1],
		[1, 0],
		CLAMP,
	);
	return (
		<div
			style={{
				position: 'absolute',
				left: MARGIN,
				right: MARGIN,
				bottom: 64,
				height: 88,
				boxSizing: 'border-box',
				paddingLeft: 32,
				paddingRight: 32,
				display: 'flex',
				alignItems: 'center',
				gap: 32,
				backgroundColor: PANEL,
				borderLeft: `8px solid ${RED}`,
				opacity: p * out,
				translate: `0 ${(1 - p) * 40}px`,
				fontSize: 34,
				fontWeight: 700,
			}}
		>
			<span style={{fontWeight: 900}}>{title}</span>
			<span style={{flex: 1}}>
				{headline} {headlineAccent}
			</span>
			<span style={{fontSize: 28, color: MUTED}}>출처 · {sources.join(' · ')}</span>
		</div>
	);
};

export const NewsBrief: React.FC<NewsBriefProps> = (props) => {
	const {fps} = useVideoConfig();
	const at = (sec: number) => Math.round(sec * fps);
	return (
		<>
			<AbsoluteFill
				style={{
					backgroundColor: NAVY,
					color: '#fff',
					fontFamily: FONT,
					wordBreak: 'keep-all'
				}}
			>
				<Sequence name="오프닝" durationInFrames={at(2.5)}>
					<Opening {...props} />
				</Sequence>
				<Sequence name="헤드라인" from={at(2.5)} durationInFrames={at(5.5)}>
					<HeadlineScene {...props} />
				</Sequence>
				<Sequence name="핵심 수치" from={at(8)} durationInFrames={at(6)}>
					<StatScene {...props} />
				</Sequence>
				<Sequence name="본문" from={at(14)} durationInFrames={at(6)}>
					<PointsScene {...props} />
				</Sequence>
				<Sequence name="출처" from={at(20)} durationInFrames={at(4)}>
					<SourceScene {...props} />
				</Sequence>
				<Sequence name="하단 자막 바" from={at(2.5)} durationInFrames={at(17.5)}>
					<LowerThird {...props} />
				</Sequence>
			</AbsoluteFill>
			<Marker from={243} color={'#f30b6a'} />
			<Marker from={137}>마크</Marker>
		</>
	);
};
