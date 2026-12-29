// Remotion Elements의 "Polaroid Pictures"를 세로 사진과 한글 손글씨에 맞게 고친 것
// https://www.remotion.dev/elements/storytelling/polaroid-pictures/
import {fontFamily, loadFont} from '@remotion/google-fonts/NanumPenScript';
import React from 'react';
import {
	AbsoluteFill,
	Easing,
	Img,
	Interactive,
	interpolate,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';

loadFont('normal', {ignoreTooManyRequestsWarning: true});

export type PolaroidPicturesProps = {
	readonly title: string;
	readonly photos: readonly {readonly file: string; readonly caption: string}[];
};

const CARD = 524;
// 사진 원본과 같은 3:4 비율이라 얼굴과 라벨이 잘리지 않는다
const PHOTO = {width: 480, height: 640} as const;
const GAP_SECONDS = 1.1;
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const POSES = [
	{rotate: -4, fromRotate: -20, from: [-620, 260], tape: -5, drop: 10},
	{rotate: 3, fromRotate: 16, from: [120, 900], tape: 4, drop: -6},
	{rotate: -2.5, fromRotate: 15, from: [680, 380], tape: -3, drop: 12},
] as const;

export const PolaroidPictures: React.FC<PolaroidPicturesProps> = ({title, photos}) => {
	const frame = useCurrentFrame();
	const {fps, width, durationInFrames: d} = useVideoConfig();
	const step = width / (photos.length * 2);
	const out = interpolate(frame, [d - 16, d - 1], [0, 1], {
		...CLAMP,
		easing: Easing.in(Easing.cubic),
	});
	return (
		<AbsoluteFill style={{color: '#2A1710'}}>
			<Interactive.Div
				name="사진 제목"
				style={{
					position: 'absolute',
					top: 52,
					width: '100%',
					textAlign: 'center',
					fontSize: 78,
					fontWeight: 900,
					letterSpacing: -3,
					opacity: interpolate(frame, [4, 16], [0, 1], CLAMP) * (1 - out),
				}}
			>
				{title}
			</Interactive.Div>
			{photos.map((photo, i) => {
				const pose = POSES[i % POSES.length];
				const start = Math.round((0.35 + i * GAP_SECONDS) * fps);
				const p = interpolate(frame, [start, start + 26], [0, 1], {
					...CLAMP,
					easing: Easing.bezier(0.16, 1, 0.3, 1),
				});
				// 즉석 사진이 서서히 또렷해지는 느낌
				const develop = interpolate(frame, [start + 6, start + 32], [0, 1], CLAMP);
				const x = (1 - p) * pose.from[0] + out * (i - 1) * 260;
				const y = (1 - p) * pose.from[1] + pose.drop - out * 120;
				return (
					<Interactive.Div
						key={photo.file}
						name={`사진 ${i + 1}`}
						style={{
							position: 'absolute',
							left: step * (i * 2 + 1) + (i - (photos.length - 1) / 2) * -44 - CARD / 2,
							top: 222,
							width: CARD,
							boxSizing: 'border-box',
							padding: '22px 22px 0',
							backgroundColor: '#FFFDFA',
							boxShadow:
								'0 28px 58px rgba(60,30,8,.22), 0 5px 14px rgba(60,30,8,.1), inset 0 0 0 1px rgba(80,62,46,.06)',
							opacity: interpolate(frame, [start, start + 8], [0, 1], CLAMP) * (1 - out),
							rotate: `${pose.fromRotate + (pose.rotate - pose.fromRotate) * p}deg`,
							translate: `${x}px ${y}px`,
							zIndex: i + 1,
						}}
					>
						<div
							style={{
								position: 'absolute',
								top: -24,
								left: CARD / 2 - 75,
								width: 150,
								height: 46,
								rotate: `${pose.tape}deg`,
								backgroundColor: '#E2C98A',
								opacity: 0.75,
								zIndex: 2,
							}}
						/>
						<div style={{...PHOTO, position: 'relative', backgroundColor: '#D8CBB8'}}>
							<Img
								src={staticFile(photo.file)}
								style={{
									width: '100%',
									height: '100%',
									objectFit: 'contain',
									filter: `saturate(${0.35 + 0.65 * develop}) brightness(${1.35 - 0.35 * develop})`,
								}}
							/>
							<div
								style={{
									position: 'absolute',
									inset: 0,
									backgroundColor: '#EFE3CC',
									opacity: 0.75 * (1 - develop),
								}}
							/>
						</div>
						<div
							style={{
								height: 104,
								display: 'flex',
								alignItems: 'center',
								justifyContent: 'center',
								fontFamily: `${fontFamily}, "Noto Sans KR", sans-serif`,
								fontSize: 66,
								lineHeight: 1,
							}}
						>
							{photo.caption}
						</div>
					</Interactive.Div>
				);
			})}
		</AbsoluteFill>
	);
};
