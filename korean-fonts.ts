import {getInfo as bagelFatOne} from '@remotion/google-fonts/BagelFatOne';
import {getInfo as blackHanSans} from '@remotion/google-fonts/BlackHanSans';
import {getInfo as doHyeon} from '@remotion/google-fonts/DoHyeon';
import {getInfo as dongle} from '@remotion/google-fonts/Dongle';
import {getInfo as gaegu} from '@remotion/google-fonts/Gaegu';
import {getInfo as gamjaFlower} from '@remotion/google-fonts/GamjaFlower';
import {getInfo as gasoekOne} from '@remotion/google-fonts/GasoekOne';
import {getInfo as gowunBatang} from '@remotion/google-fonts/GowunBatang';
import {getInfo as gowunDodum} from '@remotion/google-fonts/GowunDodum';
import {getInfo as hiMelody} from '@remotion/google-fonts/HiMelody';
import {getInfo as jua} from '@remotion/google-fonts/Jua';
import {getInfo as nanumGothic} from '@remotion/google-fonts/NanumGothic';
import {getInfo as nanumMyeongjo} from '@remotion/google-fonts/NanumMyeongjo';
import {getInfo as nanumPenScript} from '@remotion/google-fonts/NanumPenScript';
import {getInfo as songMyung} from '@remotion/google-fonts/SongMyung';
import type React from 'react';
import {useLayoutEffect} from 'react';
import {continueRender, delayRender} from 'remotion';

type FontInfo = {
	readonly fontFamily: string;
	readonly fonts: Record<string, Record<string, Record<string, string>>>;
	readonly unicodeRanges: Record<string, string>;
};

const FONTS: Record<string, () => FontInfo> = {
	주아: jua,
	동글: dongle,
	베이글팻원: bagelFatOne,
	'나눔손글씨 펜': nanumPenScript,
	개구: gaegu,
	하이멜로디: hiMelody,
	감자꽃: gamjaFlower,
	검은고딕: blackHanSans,
	도현: doHyeon,
	가속원: gasoekOne,
	나눔고딕: nanumGothic,
	고운돋움: gowunDodum,
	고운바탕: gowunBatang,
	나눔명조: nanumMyeongjo,
	송명: songMyung,
};

// Studio 오른쪽 "한글 글꼴" 칸. '기본'이면 Font family에서 고른 글꼴을 쓴다
export const koreanFontField = {
	type: 'enum',
	default: '기본',
	description: '한글 글꼴',
	variants: {
		기본: {},
		주아: {},
		동글: {},
		베이글팻원: {},
		'나눔손글씨 펜': {},
		개구: {},
		하이멜로디: {},
		감자꽃: {},
		검은고딕: {},
		도현: {},
		가속원: {},
		나눔고딕: {},
		고운돋움: {},
		고운바탕: {},
		나눔명조: {},
		송명: {},
	},
} as const;

const covers = (range: string, code: number) =>
	range.split(',').some((part) => {
		const [from, to = from] = part.trim().replace(/^U\+/i, '').split('-');
		return code >= parseInt(from, 16) && code <= parseInt(to, 16);
	});

const loaded = new Map<string, Promise<void>>();

// 한글 글꼴은 100개 가까운 조각으로 나뉘어 있어, 쓰는 글자가 든 조각만 받는다
const load = (name: string, info: FontInfo, text: string) => {
	const codes = [...new Set(text)].map((c) => c.codePointAt(0) as number);
	return Promise.all(
		Object.entries(info.fonts.normal)
			.filter(([weight]) => weight === '400' || weight === '700')
			.flatMap(([weight, files]) =>
				Object.entries(files)
					.filter(([part]) =>
						codes.some((c) => covers(info.unicodeRanges[part], c)),
					)
					.map(([part, url]) => {
						const before = loaded.get(url);
						if (before) return before;
						const job = new FontFace(familyOf(name), `url(${url})`, {
							weight,
							unicodeRange: info.unicodeRanges[part],
						})
							.load()
							.then((face) => {
								document.fonts.add(face);
							});
						loaded.set(url, job);
						job.catch(() => loaded.delete(url));
						return job;
					}),
			),
	);
};

const familyOf = (name: string) => `한글 ${name}`;

export const useKoreanFontChoice = (
	name: string,
	text: string,
): React.CSSProperties => {
	useLayoutEffect(() => {
		const info = FONTS[name]?.();
		if (!info) return;
		const handle = delayRender(`글꼴 불러오기: ${name}`);
		load(name, info, text)
			.catch((e) => console.error(`${name} 글꼴을 받지 못했습니다`, e))
			.finally(() => continueRender(handle));
	}, [name, text]);
	return FONTS[name] ? {fontFamily: `"${familyOf(name)}", sans-serif`} : {};
};
