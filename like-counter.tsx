// remocn의 "GitHub Stars"에서 숫자가 굴러가는 움직임을 참고해 새로 만든 좋아요 카운트
// https://remocn.dev/docs/social/github-stars
// 실제 고객 반응으로 오해되지 않게 사람 이름·얼굴·후기는 넣지 않는다
import React from 'react';
import {
	AbsoluteFill,
	Easing,
	Interactive,
	interpolate,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';

export type LikeCounterProps = {
	readonly count: number;
	/** 실제 집계 자료의 출처. 출처와 집계일이 모두 있어야 "가상 예시" 표시가 사라진다 */
	readonly source: string;
	/** 집계일. 예: 2026년 12월 29일 */
	readonly asOf: string;
};

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const GOLD = '#E2B867';
const HEART = 'M50 88 C18 64 6 46 6 30 C6 15 17 6 29 6 C38 6 46 11 50 20 C54 11 62 6 71 6 C83 6 94 15 94 30 C94 46 82 64 50 88 Z';
const SIZE = 250;
const DIGIT = 0.6;

const Digit: React.FC<{readonly value: number; readonly place: number}> = ({value, place}) => {
	const unit = 10 ** place;
	const lower = (value % unit) / unit;
	// 아랫자리가 한 바퀴 돌 때만 윗자리가 넘어간다
	const carry = place === 0 ? value % 1 : Math.max(0, (lower - (1 - 1 / unit)) * unit);
	const roll = (Math.floor(value / unit) % 10) + carry;
	const shown = place === 0 ? 1 : interpolate(value, [unit * 0.94, unit], [0, 1], CLAMP);
	return (
		<div
			style={{
				position: 'relative',
				width: SIZE * DIGIT * shown,
				height: SIZE * 1.1,
				overflow: 'hidden',
				opacity: shown,
			}}
		>
			{Array.from({length: 11}, (_, n) => (
				<div
					key={n}
					style={{
						position: 'absolute',
						width: SIZE * DIGIT,
						lineHeight: `${SIZE * 1.1}px`,
						textAlign: 'center',
						top: (n - roll) * SIZE * 1.1,
					}}
				>
					{n % 10}
				</div>
			))}
		</div>
	);
};

export const LikeCounter: React.FC<LikeCounterProps> = ({count, source, asOf}) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames: d} = useVideoConfig();
	const t = frame / fps;
	const total = Math.max(0, Math.round(count));
	const value = interpolate(t, [0.5, 2.2], [0, total], {...CLAMP, easing: Easing.out(Easing.cubic)});
	const isReal = source.trim() !== '' && asOf.trim() !== '';
	const places = String(total).length;
	const landed = interpolate(t, [2.15, 2.3, 2.6], [0, 1, 0], CLAMP);
	const beat = t < 2.2 ? 0.08 * Math.abs(Math.sin(t * 9)) : 0.25 * landed;
	const enter = interpolate(t, [0.1, 0.5], [0, 1], {...CLAMP, easing: Easing.out(Easing.cubic)});

	return (
		<AbsoluteFill style={{color: '#FFFFFF', opacity: interpolate(frame, [d - 8, d - 1], [1, 0], CLAMP)}}>
			<svg width={1130} height={1080} style={{position: 'absolute', left: 0, top: 0}}>
				{Array.from({length: 18}, (_, i) => {
					const age = t - 0.5 - i * 0.11;
					if (age <= 0 || age >= 1.7) {
						return null;
					}
					const seed = (i * 0.618) % 1;
					const s = (0.35 + seed * 0.5) * Math.min(1, age * 5);
					const x = 190 + ((i * 263) % 800) + Math.sin(age * 4 + i) * 22;
					const y = 760 - age * (330 + seed * 180);
					return (
						<path
							key={i}
							d={HEART}
							fill={i % 3 === 0 ? '#F6DFA9' : GOLD}
							opacity={0.34 * Math.sin((age / 1.7) * Math.PI)}
							transform={`translate(${x} ${y}) rotate(${(seed - 0.5) * 40}) scale(${s})`}
						/>
					);
				})}
			</svg>
			<Interactive.Div
				name="좋아요 카운트"
				style={{
					position: 'absolute',
					left: 130,
					top: 215,
					width: 1000,
					opacity: enter,
					translate: `0px ${(1 - enter) * 30}px`,
				}}
			>
				{isReal ? null : (
					<div
						style={{
							display: 'inline-block',
							padding: '12px 34px 16px',
							borderRadius: 18,
							backgroundColor: '#FFFFFF',
							color: '#2A1710',
							fontSize: 60,
							fontWeight: 900,
							lineHeight: 1.2,
							letterSpacing: -1,
							marginBottom: 34,
						}}
					>
						가상 예시
					</div>
				)}
				<div style={{display: 'flex', alignItems: 'center', gap: 24}}>
					<svg width={92} height={92} viewBox="0 0 100 94" style={{scale: String(1 + beat)}}>
						<path d={HEART} fill={GOLD} />
					</svg>
					<div style={{fontSize: 84, fontWeight: 900, letterSpacing: -2, color: GOLD}}>좋아요</div>
				</div>
				<div style={{display: 'flex', alignItems: 'flex-end', fontSize: SIZE, fontWeight: 900, marginLeft: -8, zoom: Math.min(1, 5 / places)}}>
					{Array.from({length: places}, (_, i) => {
						const place = places - 1 - i;
						const comma = place > 0 && place % 3 === 0;
						const shown = interpolate(value, [10 ** place * 0.94, 10 ** place], [0, 1], CLAMP);
						return (
							<React.Fragment key={place}>
								<Digit value={value} place={place} />
								{comma ? (
									<div
										style={{
											width: SIZE * 0.36 * shown,
											opacity: shown,
											lineHeight: `${SIZE * 1.1}px`,
											textAlign: 'center',
										}}
									>
										,
									</div>
								) : null}
							</React.Fragment>
						);
					})}
					<div style={{fontSize: 110, lineHeight: 1, paddingBottom: 38, marginLeft: 14}}>개</div>
				</div>
				<div style={{marginTop: 22, fontSize: 40, fontWeight: 700, lineHeight: 1.45, color: '#F3E6CF'}}>
					{isReal ? (
						<>
							출처: {source}
							<br />
							집계일: {asOf}
						</>
					) : (
						<>
							화면 연출을 위해 만든 숫자입니다.
							<br />
							실제 고객 반응이나 집계 결과가 아닙니다.
						</>
					)}
				</div>
			</Interactive.Div>
		</AbsoluteFill>
	);
};
