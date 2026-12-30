import { BasicCaptions } from './basic-captions.element';
import React from 'react';
import {
	AbsoluteFill,
	Easing,
	Sequence,
	interpolate,
	spring,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
	Marker,
	type CalculateMetadataFunction,
} from 'remotion';

import {Audio} from '@remotion/media';
import {PromoCaptions, type PromoCaption} from './promo-captions';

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
	/** 화면 아래 자막. 시각은 영상 처음부터 센 초 */
	readonly captions: readonly PromoCaption[];
	/** public 폴더에 있는 내레이션 파일 이름 */
	readonly voice: string;
	/** 요약 내레이션 파일 이름 */
	readonly summaryVoice: string;
	/** both: 소희가 끝나면 같은 화면이 라이언 목소리로 한 번 더 나온다 */
	readonly speaker: 'both' | 'sohee' | 'ryan';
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
				padding: `96px ${MARGIN}px 230px`,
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
		<Scene>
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
		<Scene fadeOutFrames={12}>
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
				bottom: 28,
				height: 80,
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

const BODY_FRAMES = 720;

export const newsBriefMetadata: CalculateMetadataFunction<NewsBriefProps> = ({props}) => ({
	durationInFrames: props.speaker === 'both' ? BODY_FRAMES * 2 : BODY_FRAMES,
});

const VoiceLabel: React.FC<{readonly text: string}> = ({text}) => (
	<div
		style={{
			position: 'absolute',
			top: 36,
			right: MARGIN,
			padding: '8px 26px 12px',
			borderRadius: 999,
			border: `3px solid ${MUTED}`,
			color: '#fff',
			fontFamily: FONT,
			fontSize: 34,
			fontWeight: 700,
		}}
	>
		{text}
	</div>
);

const NewsBody: React.FC<NewsBriefProps & {readonly reader: 'sohee' | 'ryan'}> = ({reader, ...props}) => {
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
				<PromoCaptions captions={props.captions} bottom={128} background="rgba(0,0,0,.78)" />
				{reader === 'sohee' ? (
					<>
						<Audio name="소희 내레이션" src={staticFile(props.voice)} />
						<BasicCaptions
							captions={[
								{
									text: '뉴스',
									startMs: 540,
									endMs: 980,
									timestampMs: 760,
									confidence: null,
								},
								{
									text: ' 브리핑입니다.',
									startMs: 980,
									endMs: 2540,
									timestampMs: 1760,
									confidence: null,
								},
								{
									text: ' AI',
									startMs: 3120,
									endMs: 3440,
									timestampMs: 3280,
									confidence: null,
								},
								{
									text: ' 반도체',
									startMs: 3440,
									endMs: 3900,
									timestampMs: 3670,
									confidence: null,
								},
								{
									text: ' 수출이',
									startMs: 3900,
									endMs: 4700,
									timestampMs: 4300,
									confidence: null,
								},
								{
									text: ' 역대',
									startMs: 4700,
									endMs: 5020,
									timestampMs: 4860,
									confidence: null,
								},
								{
									text: ' 최대',
									startMs: 5020,
									endMs: 5400,
									timestampMs: 5210,
									confidence: null,
								},
								{
									text: ' 기록했습니다.',
									startMs: 5400,
									endMs: 6860,
									timestampMs: 6130,
									confidence: null,
								},
								{
									text: ' 21',
									startMs: 8540,
									endMs: 8900,
									timestampMs: 8720,
									confidence: null,
								},
								{
									text: ' 동안',
									startMs: 8900,
									endMs: 9520,
									timestampMs: 9210,
									confidence: null,
								},
								{
									text: ' 87억',
									startMs: 9520,
									endMs: 10160,
									timestampMs: 9840,
									confidence: null,
								},
								{
									text: ' 달러',
									startMs: 10160,
									endMs: 11120,
									timestampMs: 10640,
									confidence: null,
								},
								{
									text: ' 전년보다',
									startMs: 11120,
									endMs: 12200,
									timestampMs: 11660,
									confidence: null,
								},
								{
									text: ' 21',
									startMs: 12200,
									endMs: 12480,
									timestampMs: 12340,
									confidence: null,
								},
								{
									text: '%',
									startMs: 12480,
									endMs: 12500,
									timestampMs: 12490,
									confidence: null,
								},
								{
									text: ' 늘었습니다.',
									startMs: 12840,
									endMs: 14160,
									timestampMs: 13500,
									confidence: null,
								},
								{
									text: ' 전년을',
									startMs: 14700,
									endMs: 15480,
									timestampMs: 15090,
									confidence: null,
								},
								{
									text: ' 100으로',
									startMs: 15480,
									endMs: 16140,
									timestampMs: 15810,
									confidence: null,
								},
								{
									text: ' 보면',
									startMs: 16140,
									endMs: 17000,
									timestampMs: 16570,
									confidence: null,
								},
								{
									text: ' 올해는',
									startMs: 17000,
									endMs: 17480,
									timestampMs: 17240,
									confidence: null,
								},
								{
									text: ' 121입니다.',
									startMs: 17480,
									endMs: 19520,
									timestampMs: 18500,
									confidence: null,
								},
								{
									text: ' 출처는',
									startMs: 20380,
									endMs: 21360,
									timestampMs: 20870,
									confidence: null,
								},
								{
									text: ' 산업통상자원부와',
									startMs: 21360,
									endMs: 23020,
									timestampMs: 22190,
									confidence: null,
								},
								{
									text: ' 관세청입니다.',
									startMs: 23020,
									endMs: 24001,
									timestampMs: 23511,
									confidence: null,
								},
							]}
							durationInFrames={720}
							hidden
						/>
					</>
				) : (
					<Audio name="라이언 요약" src={staticFile(props.summaryVoice)} />
				)}
			</AbsoluteFill>
		</>
	);
};

export const NewsBrief: React.FC<NewsBriefProps> = (props) => (
	<>
		{props.speaker === 'both' ? (
			<>
				<Sequence name="1. 소희 목소리" durationInFrames={BODY_FRAMES}>
					<NewsBody {...props} reader="sohee" />
					<VoiceLabel text="목소리 1 · 소희" />
				</Sequence>
				<Sequence name="2. 라이언 목소리" from={BODY_FRAMES} durationInFrames={BODY_FRAMES}>
					<NewsBody {...props} reader="ryan" />
					<VoiceLabel text="목소리 2 · 라이언" />
				</Sequence>
			</>
		) : (
			<NewsBody {...props} reader={props.speaker} />
		)}
		<Marker from={243} color={'#f30b6a'} />
		<Marker from={109}>마크</Marker>
	</>
);
