// remocn의 "Reels Feed" 움직임을 참고해 새로 만든 릴스 화면 (좋아요 수, 인증 배지, 댓글 없음)
// https://remocn.dev/docs/social/reels-feed
import {Video} from '@remotion/media';
import React from 'react';
import {
	AbsoluteFill,
	Easing,
	Img,
	Interactive,
	Sequence,
	interpolate,
	spring,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';

export type ReelsFeedSceneProps = {
	/** public 폴더의 영상 파일. 가로 영상은 가운데에, 세로 영상은 화면 가득 들어간다 */
	readonly video: string;
	readonly title: string;
	readonly text: string;
	readonly caption: string;
	readonly brand: string;
	readonly name: readonly string[];
	readonly photo: string;
};

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const PHONE = {width: 540, height: 984, left: 1150, top: 48} as const;
const BEZEL = 14;
const W = PHONE.width - BEZEL * 2;
const H = PHONE.height - BEZEL * 2;
const SWIPE = 1.3;
const TAP = 4.3;
const HEART = 'M50 88 C18 64 6 46 6 30 C6 15 17 6 29 6 C38 6 46 11 50 20 C54 11 62 6 71 6 C83 6 94 15 94 30 C94 46 82 64 50 88 Z';

const Actions: React.FC<{readonly liked: number}> = ({liked}) => (
	<div style={{position: 'absolute', right: 22, bottom: 130, display: 'flex', flexDirection: 'column', gap: 26}}>
		<svg width={48} height={48} viewBox="0 0 100 94" style={{overflow: 'visible', scale: String(1 + 0.35 * Math.sin(liked * Math.PI))}}>
			<path d={HEART} fill={liked > 0 ? '#E2B867' : 'none'} stroke={liked > 0 ? '#E2B867' : '#FFFFFF'} strokeWidth={8} />
		</svg>
		<svg width={48} height={48} viewBox="0 0 64 64" fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round">
			<path d="M32 7C17 7 6 17 6 30C6 38 10 44 16 48L14 58L25 52C27 53 30 53 32 53C47 53 58 43 58 30C58 17 47 7 32 7Z" />
		</svg>
		<svg width={48} height={48} viewBox="0 0 64 64" fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinejoin="round">
			<path d="M57 8L6 24L27 35L38 57Z M57 8L27 35" />
		</svg>
	</div>
);

const Footer: React.FC<{readonly brand: string; readonly photo: string; readonly caption: string}> = ({
	brand,
	photo,
	caption,
}) => (
	<div style={{position: 'absolute', left: 24, right: 100, bottom: 44, color: '#FFFFFF'}}>
		<div style={{display: 'flex', alignItems: 'center', gap: 14}}>
			<Img
				src={staticFile(photo)}
				style={{width: 58, height: 58, borderRadius: '50%', objectFit: 'cover', objectPosition: '50% 62%', border: '2px solid #FFFFFF'}}
			/>
			<div style={{fontSize: 28, fontWeight: 900, whiteSpace: 'nowrap'}}>{brand}</div>
		</div>
		<div style={{marginTop: 12, fontSize: 28, fontWeight: 500, lineHeight: 1.35}}>{caption}</div>
	</div>
);

const SHADE = 'linear-gradient(rgba(20,8,3,.45), transparent 22%, transparent 62%, rgba(20,8,3,.82))';

export const ReelsFeedScene: React.FC<ReelsFeedSceneProps> = ({video, title, text, caption, brand, name, photo}) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames: d} = useVideoConfig();
	const t = frame / fps;
	const rise = spring({frame: frame - 6, fps, config: {damping: 16, stiffness: 110}});
	const out = interpolate(frame, [d - 10, d - 1], [1, 0], CLAMP);
	const swipe = interpolate(t, [SWIPE, SWIPE + 0.55], [0, 1], {...CLAMP, easing: Easing.bezier(0.3, 0, 0.1, 1)});
	const liked = interpolate(t, [TAP + 0.12, TAP + 0.5], [0, 1], CLAMP);
	const burst = spring({frame: frame - Math.round((TAP + 0.12) * fps), fps, config: {damping: 9, stiffness: 160, mass: 0.7}});
	const enter = (delay: number): React.CSSProperties => {
		const p = interpolate(t, [delay, delay + 0.5], [0, 1], {...CLAMP, easing: Easing.out(Easing.cubic)});
		return {opacity: p, translate: `0px ${(1 - p) * 34}px`};
	};
	// 손가락 자리: 위로 밀기, 그다음 두 번 누르기
	const finger = Math.max(
		interpolate(t, [SWIPE - 0.25, SWIPE - 0.1, SWIPE + 0.4, SWIPE + 0.55], [0, 1, 1, 0], CLAMP),
		interpolate(t, [TAP - 0.3, TAP - 0.15, TAP + 0.25, TAP + 0.4], [0, 1, 1, 0], CLAMP),
	);
	const fingerY = t < SWIPE + 0.6 ? 700 - 380 * swipe : H * 0.75;
	const tap = interpolate(t, [TAP - 0.08, TAP, TAP + 0.08, TAP + 0.16, TAP + 0.24], [1, 0.7, 1, 0.7, 1], CLAMP);

	return (
		<AbsoluteFill style={{opacity: out}}>
			<Interactive.Div
				name="릴스 안내 글"
				style={{
					position: 'absolute',
					left: 140,
					top: 0,
					width: 900,
					height: 1080,
					display: 'flex',
					flexDirection: 'column',
					justifyContent: 'center',
				}}
			>
				<div style={{...enter(0.3), fontSize: 52, fontWeight: 700, color: '#A4510F'}}>{brand}</div>
				<div style={{...enter(0.42), marginTop: 10, fontSize: 122, fontWeight: 900, letterSpacing: -5, lineHeight: 1.2, whiteSpace: 'pre-line'}}>
					{title}
				</div>
				<div style={{...enter(0.56), marginTop: 28, fontSize: 48, fontWeight: 500, lineHeight: 1.45, color: '#6E5A4A', whiteSpace: 'pre-line'}}>
					{text}
				</div>
			</Interactive.Div>
			<Interactive.Div
				name="릴스 휴대폰"
				style={{
					position: 'absolute',
					...PHONE,
					borderRadius: 76,
					backgroundColor: '#1B0B05',
					boxShadow: '0 0 0 3px #C9A45C, 0 44px 90px rgba(60,30,8,.34)',
					opacity: interpolate(frame, [6, 12], [0, 1], CLAMP),
					translate: `0px ${(1 - rise) * 420}px`,
					rotate: `${(1 - rise) * 6}deg`,
				}}
			>
				<div
					style={{
						position: 'absolute',
						left: BEZEL,
						top: BEZEL,
						width: W,
						height: H,
						borderRadius: 62,
						overflow: 'hidden',
						backgroundColor: '#1B0B05',
					}}
				>
					<div style={{position: 'absolute', width: W, height: H, translate: `0px ${-H * swipe}px`}}>
						<Img src={staticFile(photo)} style={{width: W, height: H, objectFit: 'cover', objectPosition: '50% 60%'}} />
						<div style={{position: 'absolute', inset: 0, background: SHADE}} />
						<Footer brand={brand} photo={photo} caption={name.join(' ')} />
						<Actions liked={0} />
					</div>
					<div style={{position: 'absolute', width: W, height: H, translate: `0px ${H * (1 - swipe)}px`, overflow: 'hidden'}}>
						<Img
							src={staticFile(photo)}
							style={{
								position: 'absolute',
								width: W,
								height: H,
								objectFit: 'cover',
								objectPosition: '50% 60%',
								filter: 'blur(26px) brightness(.42)',
								scale: '1.2',
							}}
						/>
						<Sequence name="홍보 영상" from={Math.round((SWIPE + 0.1) * fps)} layout="none">
							<Video
								src={staticFile(video)}
								muted
								loop
								style={{position: 'absolute', left: 0, top: 0, width: W, height: H, objectFit: 'contain'}}
							/>
						</Sequence>
						<div style={{position: 'absolute', inset: 0, background: SHADE}} />
						<div
							style={{
								position: 'absolute',
								top: 112,
								width: W,
								textAlign: 'center',
								color: '#FFE9BD',
								fontSize: 54,
								fontWeight: 900,
								lineHeight: 1.25,
								letterSpacing: -2,
							}}
						>
							{name.map((line) => (
								<div key={line}>{line}</div>
							))}
						</div>
						<Footer brand={brand} photo={photo} caption={caption} />
						<Actions liked={liked} />
						<div
							style={{
								position: 'absolute',
								left: 0,
								bottom: 14,
								height: 6,
								width: W * interpolate(t, [SWIPE + 0.1, d / fps], [0, 1], CLAMP),
								backgroundColor: '#E2B867',
							}}
						/>
					</div>
					<div style={{position: 'absolute', left: W / 2 - 62, top: 16, width: 124, height: 34, borderRadius: 20, backgroundColor: '#000000'}} />
					<svg
						width={220}
						height={207}
						viewBox="0 0 100 94"
						style={{
							position: 'absolute',
							left: W / 2 - 110,
							top: H * 0.75 - 104,
							scale: String(burst),
							rotate: '-8deg',
							opacity: interpolate(t, [TAP + 0.12, TAP + 0.16, TAP + 0.75, TAP + 1], [0, 0.95, 0.95, 0], CLAMP),
							filter: 'drop-shadow(0 8px 20px rgba(0,0,0,.4))',
						}}
					>
						<path d={HEART} fill="#F0CB7C" />
					</svg>
					<div
						style={{
							position: 'absolute',
							left: W / 2 - 38,
							top: fingerY - 38,
							width: 76,
							height: 76,
							borderRadius: '50%',
							backgroundColor: 'rgba(255,255,255,.55)',
							boxShadow: '0 0 0 3px rgba(255,255,255,.8)',
							opacity: finger,
							scale: String(tap),
						}}
					/>
				</div>
			</Interactive.Div>
		</AbsoluteFill>
	);
};
