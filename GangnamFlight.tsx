import * as maplibregl from 'maplibre-gl';
import type {StyleSpecification} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {
	AbsoluteFill,
	Easing,
	Sequence,
	interpolate,
	random,
	staticFile,
	useCurrentFrame,
	useDelayRender,
	useVideoConfig,
} from 'remotion';
import geo from './gangnam-flight.geo.json';
import {Distance, Panel, Pin} from './MapStory';

export type GangnamFlightProps = {
	readonly startLabel: string;
	readonly endLabel: string;
	readonly midLabel: string;
	readonly distanceKm: number;
	readonly duration: string;
	readonly showStations: boolean;
};

export type LngLat = readonly [number, number];

export const INK = '#12233D';
export const YELLOW = '#FFCF33';
const ROUTE = '#FF5A36';
const HAZE = '#FBE3C4';
export const FONT = '"Noto Sans KR", "Malgun Gothic", sans-serif';
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const W = 1920;
const H = 1080;
// 카메라에서 화면 중심까지의 거리(픽셀). MapLibre 기본 화각 기준
export const CAMERA_PX = H / 2 / Math.tan((36.87 * Math.PI) / 360);

// 장면 시각(초)
export const T = {pin: 3, zoomEnd: 5.2, draw: 5.5, arrive: 13, zoomOut: 14, outro: 15.4} as const;

export const route = geo.route as unknown as readonly LngLat[];
const M_LAT = 110990;
const M_LNG = 111320 * Math.cos((37.504 * Math.PI) / 180);
const meters = (a: LngLat, b: LngLat) => ({
	x: (b[0] - a[0]) * M_LNG,
	y: (b[1] - a[1]) * M_LAT,
});
export const lengths = route.reduce<number[]>((acc, p, i) => {
	if (i === 0) return [0];
	const d = meters(route[i - 1], p);
	return [...acc, acc[i - 1] + Math.hypot(d.x, d.y)];
}, []);
export const TOTAL = lengths[lengths.length - 1];

export const pointAt = (progress: number): LngLat => {
	const d = Math.min(1, Math.max(0, progress)) * TOTAL;
	const i = Math.max(1, lengths.findIndex((l) => l >= d));
	const f = (d - lengths[i - 1]) / Math.max(lengths[i] - lengths[i - 1], 0.001);
	const [a, b] = [route[i - 1], route[i]];
	return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
};
// 골목을 꺾을 때 카메라가 흔들리지 않게 앞뒤 경로를 평균 낸다
const smoothAt = (progress: number, spread: number): LngLat => {
	const n = 41;
	let [x, y] = [0, 0];
	for (let i = 0; i < n; i++) {
		const p = pointAt(progress + (i / (n - 1) - 0.5) * spread);
		x += p[0] / n;
		y += p[1] / n;
	}
	return [x, y];
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const cameraAt = (t: number) => {
	const ease = {...CLAMP, easing: Easing.inOut(Easing.cubic)};
	const near = interpolate(t, [T.pin - 0.8, T.zoomEnd, T.zoomOut, T.outro + 0.6], [0, 1, 1, 0], ease);
	const progress = interpolate(t, [T.draw, T.arrive], [0, 1], {
		...CLAMP,
		easing: Easing.inOut(Easing.quad),
	});
	const back = smoothAt(progress - 0.12, 0.3);
	const ahead = smoothAt(progress + 0.12, 0.3);
	const dir = meters(back, ahead);
	const heading = (Math.atan2(dir.x, dir.y) * 180) / Math.PI;
	const follow = smoothAt(progress, 0.08);
	const wide: LngLat = [127.0125, 37.5035];
	const wideBearing = t < 9 ? -52 + t * 2.4 : 14 + (t - T.outro) * 3;
	return {
		progress,
		center: [mix(wide[0], follow[0], near), mix(wide[1], follow[1], near)] as [number, number],
		zoom: mix(13.75, 15.75, near),
		pitch: mix(74, 75, near),
		bearing: mix(wideBearing, heading, near),
	};
};
type Camera = ReturnType<typeof cameraAt>;

// 카메라 뒤에 있는 지점은 화면 좌표가 뒤집히므로 앞쪽 거리(미터)를 따로 구한다
const depthOf = (cam: Camera, at: LngLat) => {
	const mpp = (Math.cos((cam.center[1] * Math.PI) / 180) * 40075016.7) / (512 * 2 ** cam.zoom);
	const pitch = (cam.pitch * Math.PI) / 180;
	const b = (cam.bearing * Math.PI) / 180;
	const d = meters(cam.center, at);
	return CAMERA_PX * mpp + (d.x * Math.sin(b) + d.y * Math.cos(b)) * Math.sin(pitch);
};
const horizonY = (pitch: number) =>
	H / 2 - CAMERA_PX * Math.tan(((90 - pitch) * Math.PI) / 180);

const road = (id: string, classes: string[], color: string, w: number) =>
	({
		id,
		type: 'line',
		source: 'osm',
		'source-layer': 'transportation',
		filter: ['in', ['get', 'class'], ['literal', classes]],
		layout: {'line-cap': 'round', 'line-join': 'round'},
		paint: {
			'line-color': color,
			'line-width': ['interpolate', ['exponential', 2], ['zoom'], 13, w / 6, 16, w],
		},
	}) as const;

const line = (coordinates: readonly LngLat[]) =>
	({
		type: 'Feature',
		properties: {},
		geometry: {type: 'LineString', coordinates: coordinates as [number, number][]},
	}) as const;

const routeLayer = (id: string, color: string, w: number, opacity: number) =>
	({
		id,
		type: 'line',
		source: 'route',
		layout: {'line-cap': 'round', 'line-join': 'round'},
		paint: {
			'line-color': color,
			'line-width': ['interpolate', ['linear'], ['zoom'], 13.7, w, 15.7, w],
			'line-opacity': opacity,
		},
	}) as const;

const style = {
	version: 8,
	sources: {
		osm: {type: 'vector', url: 'https://tiles.openfreemap.org/planet'},
		// 국토교통부 GIS건물통합정보(2026-12-09)로 만든 실제 건물 터와 높이
		gis: {
			type: 'vector',
			tiles: [
				`${typeof window === 'undefined' ? '' : window.location.origin}${staticFile('gangnam-buildings')}/{z}/{x}/{y}.pbf`,
			],
			minzoom: 10,
			maxzoom: 14,
			bounds: [126.8, 37.42, 127.18, 37.62],
		},
		route: {type: 'geojson', data: line([route[0], route[0]])},
	},
	sky: {
		'sky-color': '#4F9BE0',
		'horizon-color': HAZE,
		'fog-color': HAZE,
		'sky-horizon-blend': 0.45,
		'horizon-fog-blend': 0.6,
		'fog-ground-blend': 0.6,
	},
	light: {anchor: 'map', position: [1.3, 235, 48], color: '#FFF4E2', intensity: 0.22},
	layers: [
		{id: 'bg', type: 'background', paint: {'background-color': '#E9E1D3'}},
		{
			id: 'green',
			type: 'fill',
			source: 'osm',
			'source-layer': 'landcover',
			paint: {'fill-color': '#A9C48A'},
		},
		{
			id: 'park',
			type: 'fill',
			source: 'osm',
			'source-layer': 'park',
			paint: {'fill-color': '#A9C48A'},
		},
		{
			id: 'water',
			type: 'fill',
			source: 'osm',
			'source-layer': 'water',
			paint: {'fill-color': '#4C93BC'},
		},
		road('small', ['minor', 'service'], '#F8F4EC', 7),
		road('middle', ['tertiary', 'secondary'], '#FFFFFF', 13),
		road('big', ['primary', 'trunk', 'motorway'], '#FFF3D2', 22),
		routeLayer('route-edge', '#FFFFFF', 20, 1),
		routeLayer('route-line', ROUTE, 12, 1),
		{
			id: 'buildings',
			type: 'fill-extrusion',
			source: 'gis',
			'source-layer': 'building',
			minzoom: 10,
			paint: {
				'fill-extrusion-color': [
					'interpolate',
					['linear'],
					['get', 'h'],
					0,
					'#FFF6EA',
					25,
					'#FBE9D2',
					70,
					'#E4E6EE',
					160,
					'#A9C8E8',
				],
				'fill-extrusion-height': ['get', 'h'],
				'fill-extrusion-vertical-gradient': true,
			},
		},
		// 건물에 가린 구간도 옅게 비쳐 길을 놓치지 않게 한다
		routeLayer('route-ghost', ROUTE, 9, 0.65),
	],
} as unknown as StyleSpecification;

const Clouds: React.FC<{readonly y: number; readonly bearing: number}> = ({y, bearing}) => {
	const frame = useCurrentFrame();
	return (
		<svg
			width={W}
			height={Math.max(y, 1)}
			style={{position: 'absolute', left: 0, top: 0}}
		>
			<defs>
				<filter id="flight-cloud" x="-20%" y="-60%" width="140%" height="220%">
					<feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves={4} seed={7} />
					<feDisplacementMap in="SourceGraphic" scale={60} />
					<feGaussianBlur stdDeviation={9} />
				</filter>
			</defs>
			{Array.from({length: 9}, (_, i) => {
				const far = random(`far${i}`);
				// 카메라가 돌면 구름도 하늘에 고정된 것처럼 함께 흐른다
				const x =
					((((random(`x${i}`) * 3600 - bearing * 46 + frame * (0.3 + far)) % 3600) + 3600) % 3600) - 700;
				const w = 200 + (1 - far) * 260;
				return (
					<g key={i} filter="url(#flight-cloud)" opacity={0.85 - far * 0.35}>
						<ellipse cx={x} cy={y - 50 - (1 - far) * 190} rx={w} ry={w * 0.09} fill="#fff" />
						<ellipse cx={x + w * 0.2} cy={y - 66 - (1 - far) * 190} rx={w * 0.5} ry={w * 0.12} fill="#fff" />
					</g>
				);
			})}
		</svg>
	);
};

export const GangnamFlight: React.FC<GangnamFlightProps> = ({
	startLabel,
	endLabel,
	midLabel,
	distanceKm,
	duration,
	showStations,
}) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const {delayRender, continueRender, cancelRender} = useDelayRender();
	const box = useRef<HTMLDivElement>(null);
	const [map, setMap] = useState<maplibregl.Map | null>(null);
	const [loading] = useState(() => delayRender('3D 지도 불러오기', {timeoutInMilliseconds: 60000}));
	const at = (sec: number) => Math.round(sec * fps);
	const cam = useMemo(() => cameraAt(frame / fps), [frame, fps]);

	useEffect(() => {
		if (!box.current) return;
		maplibregl.setWorkerUrl(
			URL.createObjectURL(
				new Blob(
					[
						`import "https://unpkg.com/maplibre-gl@${maplibregl.getVersion()}/dist/maplibre-gl-worker.mjs";`,
					],
					{type: 'text/javascript'},
				),
			),
		);
		const first = cameraAt(0);
		const instance = new maplibregl.Map({
			container: box.current,
			style,
			center: first.center,
			zoom: first.zoom,
			pitch: first.pitch,
			bearing: first.bearing,
			maxPitch: 85,
			interactive: false,
			attributionControl: false,
			fadeDuration: 0,
			pixelRatio: 1,
			canvasContextAttributes: {preserveDrawingBuffer: true, antialias: true},
		});
		instance.on('error', (e) => console.warn('지도 조각을 받지 못했습니다', e.error?.message));
		instance.once('idle', () => {
			setMap(instance);
			continueRender(loading);
		});
		return () => instance.remove();
	}, [cancelRender, continueRender, loading]);

	useLayoutEffect(() => {
		if (!map) return;
		const handle = delayRender('3D 지도 그리기', {timeoutInMilliseconds: 60000});
		const done = () => continueRender(handle);
		const walked = lengths.filter((l) => l < cam.progress * TOTAL).length;
		(map.getSource('route') as maplibregl.GeoJSONSource).setData(
			line([...route.slice(0, Math.max(walked, 1)), pointAt(cam.progress)]),
		);
		map.jumpTo({center: cam.center, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing});
		map.once('idle', done);
		map.triggerRepaint();
		return () => {
			map.off('idle', done);
			done();
		};
	}, [cam, continueRender, delayRender, map]);

	// 같은 프레임의 카메라로 옮긴 뒤 좌표를 구해야 핀이 지도와 어긋나지 않는다
	const project = (p: LngLat) => {
		if (!map) return null;
		const depth = depthOf(cam, p);
		if (depth < 150) return null;
		map.jumpTo({center: cam.center, zoom: cam.zoom, pitch: cam.pitch, bearing: cam.bearing});
		const {x, y} = map.project(p as [number, number]);
		return {x, y, depth};
	};
	const hy = horizonY(cam.pitch);
	const marker = project(pointAt(cam.progress));
	const pins = [
		{p: 0, color: '#1F4BE0', delay: at(T.pin + 0.2), label: `출발 · ${startLabel}`},
		{
			p: 0.5,
			color: '#B87900',
			delay: at((T.draw + T.arrive) / 2),
			label: midLabel,
			sub: `${(distanceKm / 2).toFixed(1)}km`,
		},
		{p: 1, color: '#DB3B2F', delay: at(T.arrive), label: `도착 · ${endLabel}`},
	];

	return (
		<AbsoluteFill
			style={{
				backgroundColor: HAZE,
				fontFamily: FONT,
				overflow: 'hidden'
			}}
		>
			<div ref={box} style={{position: 'absolute', width: W, height: H}} />
			<Clouds y={hy} bearing={cam.bearing} />
			<div
				style={{
					position: 'absolute',
					left: 0,
					top: hy - 60,
					width: W,
					height: 260,
					background: `linear-gradient(transparent, ${HAZE} 30%, rgba(251,227,196,.55) 50%, transparent)`,
				}}
			/>
			{showStations
				? geo.stations.map((s) => {
						const pos = project(s.at as unknown as LngLat);
						if (!pos || pos.depth > 3600) return null;
						return (
							<div
								key={s.name}
								style={{
									position: 'absolute',
									left: pos.x,
									top: pos.y - 60,
									translate: '-50% -100%',
									padding: '4px 16px 7px',
									borderRadius: 8,
									backgroundColor: 'rgba(255,255,255,.88)',
									color: INK,
									fontSize: 28,
									fontWeight: 700,
									whiteSpace: 'nowrap',
									opacity: interpolate(pos.depth, [250, 600, 2600, 3600], [0, 1, 1, 0], CLAMP),
								}}
							>
								{s.name}
							</div>
						);
					})
				: null}
			{marker && cam.progress > 0 && cam.progress < 1 ? (
				<div
					style={{
						position: 'absolute',
						left: marker.x - 27,
						top: marker.y - 27,
						width: 54,
						height: 54,
						boxSizing: 'border-box',
						borderRadius: '50%',
						backgroundColor: YELLOW,
						border: `8px solid ${INK}`,
						boxShadow: '0 6px 18px rgba(18,35,61,.4)',
					}}
				/>
			) : null}
			{pins.map((pin) => {
				const pos = project(pointAt(pin.p));
				return pos ? <Pin key={pin.p} at={pos} {...pin} /> : null;
			})}

			<Sequence name="제목" layout="none" durationInFrames={at(T.pin + 0.3)}>
				<Panel fadeOut>
					<span style={{fontSize: 100, letterSpacing: -3}}>
						{startLabel} → {endLabel}
					</span>
				</Panel>
			</Sequence>
			<Sequence
				name="이동 거리"
				layout="none"
				from={at(T.draw)}
				durationInFrames={at(T.outro - T.draw)}
			>
				<Panel fadeOut>
					<Distance progress={cam.progress} total={distanceKm} />
				</Panel>
			</Sequence>
			<Sequence
				name="총 거리와 시간"
				layout="none"
				from={at(T.outro)}
				durationInFrames={durationInFrames - at(T.outro)}
			>
				<Panel fadeOut={false}>
					<span style={{fontSize: 100, letterSpacing: -3}}>
						총 <span style={{color: YELLOW}}>{distanceKm}km</span> · {duration}
					</span>
				</Panel>
			</Sequence>
			<div
				style={{
					position: 'absolute',
					right: 0,
					bottom: 0,
					padding: '6px 14px 8px',
					backgroundColor: 'rgba(255,255,255,.88)',
					color: INK,
					fontSize: 22,
					fontWeight: 500,
				}}
			>
				건물: 국토교통부 GIS건물통합정보(브이월드) · © OpenFreeMap © OpenMapTiles · Data © OpenStreetMap contributors
			</div>
		</AbsoluteFill>
	);
};
