import React from 'react';
import {AbsoluteFill, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';

/** start와 end는 영상 처음부터 센 시각(초) */
export type PromoCaption = {readonly start: number; readonly end: number; readonly text: string};

type LineStyle = {readonly bottom?: number; readonly background?: string};

const Line: React.FC<{readonly text: string} & LineStyle> = ({
	text,
	bottom = 30,
	background = 'rgba(30,13,6,.84)',
}) => {
	const frame = useCurrentFrame();
	const {durationInFrames: d} = useVideoConfig();
	const opacity = interpolate(frame, [0, 5, d - 5, d - 1], [0, 1, 1, 0], {
		extrapolateLeft: 'clamp',
		extrapolateRight: 'clamp',
	});
	return (
		<AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: bottom}}>
			<div
				style={{
					maxWidth: 1640,
					padding: '10px 38px 14px',
					borderRadius: 20,
					backgroundColor: background,
					color: '#FFFFFF',
					fontSize: 46,
					fontWeight: 700,
					lineHeight: 1.3,
					letterSpacing: -1,
					textAlign: 'center',
					wordBreak: 'keep-all',
					whiteSpace: 'pre-line',
					opacity,
				}}
			>
				{text}
			</div>
		</AbsoluteFill>
	);
};

export const PromoCaptions: React.FC<{
	readonly captions: readonly PromoCaption[];
	/** 문장 속 {정가} 같은 자리에 들어갈 값 */
	readonly values?: Readonly<Record<string, string>>;
} & LineStyle> = ({captions, values = {}, bottom, background}) => {
	const {fps} = useVideoConfig();
	return (
		<AbsoluteFill style={{zIndex: 100, pointerEvents: 'none'}}>
			{captions.map((c, i) => {
				const from = Math.round(c.start * fps);
				const text = c.text.replace(/\{([^}]+)\}/g, (all, key: string) => values[key] ?? all);
				return (
					<Sequence
						key={i}
						name={`자막 ${i + 1}`}
						from={from}
						durationInFrames={Math.max(12, Math.round(c.end * fps) - from)}
					>
						<Line text={text} bottom={bottom} background={background} />
					</Sequence>
				);
			})}
		</AbsoluteFill>
	);
};
