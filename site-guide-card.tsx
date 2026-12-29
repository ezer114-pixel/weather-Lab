// remocn의 "X Follow Card" 움직임을 참고해 새로 만든 홈페이지 안내 카드 (인증 배지, 팔로우, 게시물 없음)
// https://remocn.dev/docs/social/x-follow-card
import React from 'react';
import {
	AbsoluteFill,
	Easing,
	Img,
	Interactive,
	interpolate,
	spring,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';

export type SiteGuideCardProps = {
	readonly siteUrl: string;
	readonly intro: string;
	readonly brand: string;
	readonly name: readonly string[];
	readonly photo: string;
	readonly children?: React.ReactNode;
};

const PLACEHOLDER_URL = 'www.celladeep.example';
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const CARD = {left: 110, top: 92, width: 900, height: 896} as const;
const PAD = 48;
const BUTTON = {width: 330, height: 92, top: 268} as const;
const CLICK = 2.2;

const textWidth = (text: string) =>
	[...text].reduce((sum, c) => sum + (c === ' ' ? 0.3 : c.charCodeAt(0) < 0x2000 ? 0.62 : 0.92), 0);

// 주소가 비었거나 예시용 주소(.example 등)면 시안으로 본다
export const readSite = (siteUrl: string) => {
	const url = siteUrl.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '') || PLACEHOLDER_URL;
	const host = url.split(/[/?#:]/)[0].toLowerCase();
	return {
		url,
		isDraft: /\.(example|test|invalid|localhost)$/.test(host) || /(^|\.)example\.(com|net|org)$/.test(host),
	};
};

export const SiteGuideCard: React.FC<SiteGuideCardProps> = ({siteUrl, intro, brand, name, photo, children}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const t = frame / fps;
	const {url, isDraft} = readSite(siteUrl);
	const title = name.join(' ');
	const inner = CARD.width - PAD * 2;

	const bounce = spring({frame: frame - 6, fps, config: {damping: 13, stiffness: 120, mass: 0.8}});
	const layer = (i: number): React.CSSProperties => {
		const p = interpolate(t, [0.25 + i * 0.1, 0.55 + i * 0.1], [0, 1], CLAMP);
		return {opacity: p, filter: p < 1 ? `blur(${(1 - p) * 8}px)` : undefined, translate: `0px ${(1 - p) * 14}px`};
	};
	const travel = interpolate(t, [1.35, CLICK - 0.08], [0, 1], {...CLAMP, easing: Easing.inOut(Easing.cubic)});
	const press = interpolate(t, [CLICK - 0.08, CLICK, CLICK + 0.14], [0, 1, 0], CLAMP);
	const clicked = t >= CLICK;
	const glow = interpolate(t, [CLICK, CLICK + 0.35], [0, 1], {...CLAMP, easing: Easing.out(Easing.cubic)});
	const ripple = interpolate(t, [CLICK, CLICK + 0.5], [0, 1], CLAMP);
	const target = {x: CARD.width - PAD - 90, y: BUTTON.top + 56};
	const cursor = {x: 940 + (target.x - 940) * travel, y: 900 + (target.y - 900) * travel};

	return (
		<AbsoluteFill>
			<Interactive.Div
				name="홈페이지 안내 카드"
				style={{
					position: 'absolute',
					...CARD,
					borderRadius: 44,
					backgroundColor: '#FFFFFF',
					boxShadow: '0 0 0 2px #EADFCB, 0 34px 80px rgba(60,30,8,.2)',
					opacity: interpolate(frame, [6, 12], [0, 1], CLAMP),
					translate: `0px ${(1 - bounce) * 70}px`,
					scale: String(0.9 + 0.1 * bounce),
				}}
			>
				<div
					style={{
						...layer(0),
						height: 230,
						borderRadius: '44px 44px 0 0',
						background: 'linear-gradient(120deg, #F8E7BD, #E2B867 60%, #C98F3A)',
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'flex-end',
						gap: 24,
						paddingRight: PAD,
					}}
				>
					{children}
				</div>
				<div
					style={{
						...layer(1),
						position: 'absolute',
						left: PAD,
						top: 118,
						width: 212,
						height: 212,
						borderRadius: '50%',
						overflow: 'hidden',
						boxShadow: '0 0 0 10px #FFFFFF, 0 10px 30px rgba(60,30,8,.25)',
					}}
				>
					<Img
						src={staticFile(photo)}
						style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 62%'}}
					/>
				</div>
				<div
					style={{
						...layer(2),
						position: 'absolute',
						right: PAD,
						...BUTTON,
						borderRadius: 999,
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						fontSize: 42,
						fontWeight: 900,
						letterSpacing: -1,
						color: clicked ? '#2B140A' : '#FFE9BD',
						backgroundColor: clicked ? '#F6DFA9' : '#2B140A',
						scale: String(1 - 0.07 * press),
					}}
				>
					{clicked ? '아래 주소 확인' : '홈페이지 보기'}
				</div>
				<div style={{position: 'absolute', left: PAD, top: 386, width: inner}}>
					<div
						style={{
							...layer(3),
							fontSize: Math.min(62, (inner / textWidth(title)) * 1.02),
							fontWeight: 900,
							letterSpacing: -2,
							lineHeight: 1.25,
							whiteSpace: 'nowrap',
						}}
					>
						{title}
					</div>
					<div style={{...layer(4), marginTop: 6, fontSize: 40, fontWeight: 700, color: '#A4510F'}}>{brand}</div>
					<div style={{...layer(5), marginTop: 14, fontSize: 40, fontWeight: 500, lineHeight: 1.35, color: '#6E5A4A'}}>
						{intro}
					</div>
				</div>
				<div
					style={{
						...layer(6),
						position: 'absolute',
						left: PAD,
						bottom: PAD,
						width: inner,
						boxSizing: 'border-box',
						padding: '22px 30px 26px',
						borderRadius: 28,
						backgroundColor: '#FBF6EC',
						boxShadow: `inset 0 0 0 ${2 + 3 * glow}px ${glow > 0 ? '#D9A94F' : '#EADFCB'}`,
					}}
				>
					{isDraft ? (
						<div
							style={{
								display: 'inline-block',
								padding: '4px 20px 8px',
								borderRadius: 12,
								backgroundColor: '#2B140A',
								color: '#FFFFFF',
								fontSize: 38,
								fontWeight: 900,
								lineHeight: 1.3,
								marginBottom: 8,
							}}
						>
							사이트 시안
						</div>
					) : null}
					<div style={{display: 'flex', alignItems: 'center', gap: 22}}>
						<svg width={56} height={56} viewBox="0 0 64 64" style={{flexShrink: 0}}>
							<g fill="none" stroke="#A4510F" strokeWidth={5}>
								<circle cx={32} cy={32} r={27} />
								<ellipse cx={32} cy={32} rx={12} ry={27} />
								<path d="M5 32H59" />
							</g>
						</svg>
						<div
							style={{
								fontSize: Math.min(64, 640 / (url.length * 0.56)),
								fontWeight: 900,
								letterSpacing: -1,
								lineHeight: 1.25,
								whiteSpace: 'nowrap',
							}}
						>
							{url}
						</div>
					</div>
				</div>
				{ripple > 0 && ripple < 1 ? (
					<div
						style={{
							position: 'absolute',
							left: target.x - 60,
							top: target.y - 60,
							width: 120,
							height: 120,
							borderRadius: '50%',
							border: '6px solid #D9A94F',
							boxSizing: 'border-box',
							scale: String(0.3 + ripple * 1.2),
							opacity: 1 - ripple,
						}}
					/>
				) : null}
				<svg
					width={74}
					height={74}
					viewBox="0 0 24 24"
					style={{
						position: 'absolute',
						left: cursor.x - 14,
						top: cursor.y - 8,
						opacity: interpolate(t, [1.2, 1.4, 3.1, 3.4], [0, 1, 1, 0], CLAMP),
						scale: String(1 - 0.15 * press),
						filter: 'drop-shadow(0 4px 8px rgba(0,0,0,.3))',
					}}
				>
					<path d="M5 3L19 13.2L12.6 14.1L9.4 20Z" fill="#2B140A" stroke="#FFFFFF" strokeWidth={1.5} strokeLinejoin="round" />
				</svg>
			</Interactive.Div>
		</AbsoluteFill>
	);
};
