import {CloudLayer, CloudsEffect} from '@takram/three-clouds';
import {
	AerialPerspectiveEffect,
	PrecomputedTexturesGenerator,
	getSunDirectionECEF,
} from '@takram/three-atmosphere';
import {DEFAULT_STBN_URL, STBNLoader} from '@takram/three-geospatial';
import {DitheringEffect, LensFlareEffect} from '@takram/three-geospatial-effects';
import {TilesRenderer} from '3d-tiles-renderer';
import {
	BrightnessContrastEffect,
	EffectComposer,
	EffectPass,
	HueSaturationEffect,
	NormalPass,
	RenderPass,
	SMAAEffect,
	ToneMappingEffect,
	ToneMappingMode,
} from 'postprocessing';
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {
	AbsoluteFill,
	Sequence,
	interpolate,
	staticFile,
	useCurrentFrame,
	useDelayRender,
	useRemotionEnvironment,
	useVideoConfig,
} from 'remotion';
import * as THREE from 'three';
import geo from './gangnam-flight.geo.json';
import {CAMERA_PX, FONT, INK, T, TOTAL, YELLOW, cameraAt, lengths, pointAt, route} from './GangnamFlight';
import type {GangnamFlightProps, LngLat} from './GangnamFlight';
import {Distance, Panel, Pin} from './MapStory';

export type GangnamSkyFlightProps = GangnamFlightProps & {
	/** 하늘의 시각 (한국 시간, 0~24) */
	readonly hour: number;
	/** 구름의 양 (0~1) */
	readonly cloudAmount: number;
	readonly showWindows: boolean;
};

const W = 1920;
const H = 1080;
const RAD = Math.PI / 180;
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const FOV = 36.87;
// 구름은 여러 번 겹쳐 그려야 매끈해진다 (4×4 조각을 나눠 그리는 방식)
const CLOUD_PASSES = 48;

// 3D 타일을 만들 때 쓴 원점과 같아야 한다
const ORIGIN = {lng: 127.0125, lat: 37.5035};
const EARTH = 6371000;
const toWorld = (p: LngLat, up = 0) => {
	const x = (p[0] - ORIGIN.lng) * 111320 * Math.cos(ORIGIN.lat * RAD);
	const n = (p[1] - ORIGIN.lat) * 110990;
	return new THREE.Vector3(x, up - (x * x + n * n) / (2 * EARTH), -n);
};

// 화면 속 좌표(동·위·남)를 지구 중심 좌표로 바꾸는 행렬. 하늘과 해 계산에 쓴다
const worldToECEF = (() => {
	const [l, a] = [ORIGIN.lng * RAD, ORIGIN.lat * RAD];
	const e2 = 0.0066943799901413165;
	const n = 6378137 / Math.sqrt(1 - e2 * Math.sin(a) ** 2);
	const up = new THREE.Vector3(Math.cos(a) * Math.cos(l), Math.cos(a) * Math.sin(l), Math.sin(a));
	const east = new THREE.Vector3(-Math.sin(l), Math.cos(l), 0);
	const south = new THREE.Vector3().crossVectors(east, up);
	return new THREE.Matrix4()
		.makeBasis(east, up, south)
		.setPosition(up.x * n, up.y * n, Math.sin(a) * n * (1 - e2));
})();

const skyCameraAt = (t: number) => {
	const cam = cameraAt(t);
	const near = (cam.zoom - 13.75) / 2;
	return {...cam, pitch: 77 + 2 * near};
};
type SkyCamera = ReturnType<typeof skyCameraAt>;
const metersPerPixel = (cam: SkyCamera) =>
	(Math.cos(cam.center[1] * RAD) * 40075016.7) / (512 * 2 ** cam.zoom);

const placeCamera = (camera: THREE.PerspectiveCamera, cam: SkyCamera) => {
	const target = toWorld(cam.center);
	const dist = CAMERA_PX * metersPerPixel(cam);
	const [p, b] = [cam.pitch * RAD, cam.bearing * RAD];
	camera.position.set(
		target.x - Math.sin(b) * Math.sin(p) * dist,
		target.y + Math.cos(p) * dist,
		target.z + Math.cos(b) * Math.sin(p) * dist,
	);
	camera.lookAt(target);
	camera.updateMatrixWorld(true);
};

// 색만 칠하고 빛은 하늘 효과가 나중에 입힌다. 여기서는 건물 그림자와 창문만 더한다
const cityMaterial = (
	sun: THREE.Vector3,
	windows: boolean,
	params: THREE.MeshLambertMaterialParameters,
) => {
	const material = new THREE.MeshLambertMaterial(params);
	material.onBeforeCompile = (shader) => {
		shader.uniforms.uSun = {value: sun};
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;\nvarying vec3 vFace;')
			.replace(
				'#include <project_vertex>',
				'#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvFace = normalize(mat3(modelMatrix) * normal);',
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				`#include <common>
				uniform vec3 uSun;
				varying vec3 vWorld;
				varying vec3 vFace;
				float cityHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`,
			)
			.replace(
				'#include <shadowmap_pars_fragment>',
				'#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>',
			)
			.replace(
				'#include <color_fragment>',
				`#include <color_fragment>
				${
					windows
						? `if (abs(vFace.y) < 0.5) {
					float up = vWorld.y + dot(vWorld.xz, vWorld.xz) / ${(2 * EARTH).toFixed(1)};
					float along = dot(vWorld.xz, normalize(vec2(-vFace.z, vFace.x)));
					bool glass = vColor.a > 0.77;
					vec2 cell = vec2(along / (glass ? 1.6 : 3.4), up / (glass ? 4.0 : 3.1));
					vec2 w = fwidth(cell);
					vec2 size = glass ? vec2(0.92, 0.78) : vec2(0.56, 0.5);
					vec2 d = abs(fract(cell) - 0.5) - size * 0.5;
					vec2 s = 1.0 - smoothstep(-w * 0.5, w * 0.5, d);
					float shown = mix(s.x * s.y, size.x * size.y, smoothstep(0.35, 0.9, max(w.x, w.y)));
					float tone = mix(cityHash(floor(cell)), 0.5, smoothstep(0.2, 0.6, max(w.x, w.y)));
					vec3 pane = mix(vec3(0.03, 0.045, 0.06), vec3(0.13, 0.18, 0.23), tone);
					diffuseColor.rgb = mix(diffuseColor.rgb, pane, shown * (glass ? 0.7 : 0.75));
				}`
						: ''
				}
				diffuseColor.a = 1.0;`,
			)
			.replace(
				'#include <opaque_fragment>',
				`float facing = smoothstep(0.0, 0.12, dot(normalize(vFace), uSun));
				outgoingLight = diffuseColor.rgb * mix(1.0, mix(0.22, 1.0, getShadowMask()), facing);
				#include <opaque_fragment>`,
			);
	};
	material.customProgramCacheKey = () => `city-${windows}-${Boolean(params.map)}`;
	return material;
};

const ribbon = (progress: number, width: number, up: number) => {
	const walked = lengths.filter((l) => l < progress * TOTAL).length;
	const pts = [...route.slice(0, Math.max(walked, 1)), pointAt(progress)].map((p) => toWorld(p, up));
	const position: number[] = [];
	const index: number[] = [];
	pts.forEach((p, i) => {
		const a = pts[Math.max(i - 1, 0)];
		const b = pts[Math.min(i + 1, pts.length - 1)];
		const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
		const [nx, nz] = [(-(b.z - a.z) / l) * width * 0.5, ((b.x - a.x) / l) * width * 0.5];
		position.push(p.x + nx, p.y, p.z + nz, p.x - nx, p.y, p.z - nz);
		if (i > 0) {
			const k = i * 2;
			index.push(k - 2, k - 1, k, k, k - 1, k + 1);
		}
	});
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
	g.setAttribute(
		'normal',
		new THREE.Float32BufferAttribute(pts.flatMap(() => [0, 1, 0, 0, 1, 0]), 3),
	);
	g.setIndex(index);
	return g;
};

const nextTick = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

type World = {
	readonly draw: (cam: SkyCamera, seconds: number, passes: number, alive: () => boolean) => Promise<void>;
	readonly dispose: () => void;
};

const createWorld = async (
	canvas: HTMLCanvasElement,
	hour: number,
	cloudAmount: number,
	showWindows: boolean,
): Promise<World> => {
	const renderer = new THREE.WebGLRenderer({
		canvas,
		antialias: false,
		stencil: false,
		preserveDrawingBuffer: true,
		powerPreference: 'high-performance',
	});
	renderer.setPixelRatio(1);
	renderer.setSize(W, H, false);
	renderer.toneMappingExposure = 7.5;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	renderer.shadowMap.autoUpdate = false;

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(FOV, W / H, 10, 400000);
	placeCamera(camera, skyCameraAt(0));

	const date = new Date(Date.UTC(2026, 9, 15) + (hour - 9) * 3600000);
	const sunECEF = getSunDirectionECEF(date, new THREE.Vector3());
	const sun = sunECEF.clone().transformDirection(worldToECEF.clone().invert());

	const light = new THREE.DirectionalLight('#fff', 1);
	const middle = toWorld([127.0125, 37.503]);
	light.position.copy(middle).addScaledVector(sun, 6000);
	light.target.position.copy(middle);
	light.castShadow = true;
	light.shadow.mapSize.set(8192, 8192);
	light.shadow.bias = -0.0006;
	light.shadow.normalBias = 1.2;
	Object.assign(light.shadow.camera, {left: -3600, right: 3600, top: 3000, bottom: -3000, near: 100, far: 12000});
	light.shadow.camera.updateProjectionMatrix();
	scene.add(light, light.target);

	const buildings = cityMaterial(sun, showWindows, {vertexColors: true});
	const tiles = new TilesRenderer(
		new URL(staticFile('gangnam-3dtiles/tileset.json'), window.location.href).href,
	);
	tiles.errorTarget = 8;
	tiles.optimizedLoadStrategy = false;
	tiles.setCamera(camera);
	tiles.setResolution(camera, W, H);
	// 화면 밖 건물의 그림자도 화면 안에 드리우도록 해의 시점도 함께 불러온다
	const sunView = new THREE.OrthographicCamera(-3600, 3600, 3000, -3000, 100, 12000);
	sunView.position.copy(light.position);
	sunView.lookAt(middle);
	sunView.updateMatrixWorld(true);
	tiles.setCamera(sunView);
	tiles.setResolution(sunView, 256, 256);
	tiles.group.rotation.x = -Math.PI / 2;
	tiles.group.updateMatrixWorld(true);
	tiles.addEventListener('load-error', (e: {error: Error}) => console.warn('도시 조각을 받지 못했습니다', e.error?.message));
	tiles.addEventListener('load-model', ({scene: model}: {scene: THREE.Object3D}) => {
		model.traverse((o) => {
			const mesh = o as THREE.Mesh;
			if (!mesh.isMesh) return;
			const map = (mesh.material as THREE.MeshStandardMaterial).map;
			if (map) {
				map.anisotropy = renderer.capabilities.getMaxAnisotropy();
				mesh.material = cityMaterial(sun, false, {map, color: '#d6d9dc'});
			} else {
				mesh.material = buildings;
				mesh.castShadow = true;
			}
			mesh.receiveShadow = true;
		});
		renderer.shadowMap.needsUpdate = true;
	});
	scene.add(tiles.group);

	const routeEdge = new THREE.Mesh(
		new THREE.BufferGeometry(),
		new THREE.MeshBasicMaterial({color: '#ffffff', side: THREE.DoubleSide}),
	);
	const routeLine = new THREE.Mesh(
		new THREE.BufferGeometry(),
		new THREE.MeshBasicMaterial({color: '#ff3a14', side: THREE.DoubleSide}),
	);
	scene.add(routeEdge, routeLine);

	const composer = new EffectComposer(renderer, {frameBufferType: THREE.HalfFloatType, multisampling: 0});
	const normalPass = new NormalPass(scene, camera);
	const aerial = new AerialPerspectiveEffect(camera, {
		normalBuffer: normalPass.texture,
		sky: true,
		sunLight: true,
		skyLight: true,
	});
	const clouds = new CloudsEffect(camera);
	clouds.qualityPreset = 'high';
	clouds.coverage = cloudAmount;
	clouds.shadow.farScale = 0.25;
	clouds.shadow.maxFar = 1e5;
	clouds.shadow.cascadeCount = 2;
	clouds.shadow.mapSize.set(512, 512);
	clouds.shadow.splitMode = 'practical';
	clouds.shadow.splitLambda = 0.71;
	// 카메라가 구름에 파묻히지 않도록 낮은 구름을 조금 올린다
	(clouds.cloudLayers as unknown as CloudLayer[])[0].altitude = 1900;
	(clouds.cloudLayers as unknown as CloudLayer[])[1].altitude = 2200;
	aerial.worldToECEFMatrix.copy(worldToECEF);
	clouds.worldToECEFMatrix.copy(worldToECEF);
	aerial.sunDirection.copy(sunECEF);
	clouds.sunDirection.copy(sunECEF);
	const connect = () => {
		aerial.overlay = clouds.atmosphereOverlay;
		aerial.shadow = clouds.atmosphereShadow;
		aerial.shadowLength = clouds.atmosphereShadowLength;
	};
	clouds.events.addEventListener('change', connect);

	composer.addPass(new RenderPass(scene, camera));
	composer.addPass(normalPass);
	composer.addPass(new EffectPass(camera, clouds, aerial));
	composer.addPass(new EffectPass(camera, new LensFlareEffect()));
	composer.addPass(
		new EffectPass(
			camera,
			new ToneMappingEffect({mode: ToneMappingMode.AGX}),
			new HueSaturationEffect({saturation: 0.22}),
			new BrightnessContrastEffect({brightness: 0.02, contrast: 0.16}),
		),
	);
	composer.addPass(new EffectPass(camera, new SMAAEffect(), new DitheringEffect()));
	const finishing = composer.passes.slice(3);
	composer.setSize(W, H, false);

	const textures = await new PrecomputedTexturesGenerator(renderer).update();
	Object.assign(aerial, textures);
	Object.assign(clouds, textures);

	const repeat = <X extends THREE.Texture>(texture: X, mip: boolean) => {
		texture.minFilter = mip ? THREE.LinearMipMapLinearFilter : THREE.LinearFilter;
		texture.magFilter = THREE.LinearFilter;
		texture.wrapS = THREE.RepeatWrapping;
		texture.wrapT = THREE.RepeatWrapping;
		texture.colorSpace = THREE.NoColorSpace;
		texture.needsUpdate = true;
		return texture;
	};
	const file = (name: string) => staticFile(`gangnam-3dtiles/clouds/${name}`);
	const volume = async (name: string, size: number) => {
		const data = new Uint8Array(await (await fetch(file(name))).arrayBuffer());
		const texture = repeat(new THREE.Data3DTexture(data, size, size, size), false);
		texture.format = THREE.RedFormat;
		texture.wrapR = THREE.RepeatWrapping;
		return texture;
	};
	const loader = new THREE.TextureLoader();
	const [weather, turbulence, shape, detail, stbn] = await Promise.all([
		loader.loadAsync(file('local_weather.png')),
		loader.loadAsync(file('turbulence.png')),
		volume('shape.bin', 128),
		volume('shape_detail.bin', 32),
		new STBNLoader().loadAsync(DEFAULT_STBN_URL),
	]);
	clouds.localWeatherTexture = repeat(weather, true);
	clouds.turbulenceTexture = repeat(turbulence, true);
	clouds.shapeTexture = shape;
	clouds.shapeDetailTexture = detail;
	clouds.stbnTexture = stbn;
	aerial.stbnTexture = stbn;

	return {
		draw: async (cam, seconds, passes, alive) => {
			placeCamera(camera, cam);
			tiles.update();
			if (passes > 1) {
				for (let i = 0, calm = 0; calm < 3 && i < 3000; i++) {
					await nextTick();
					if (!alive()) return;
					tiles.update();
					calm = tiles.loadProgress === 1 && tiles.root ? calm + 1 : 0;
				}
			}
			const scale = Math.max(1, metersPerPixel(cam) / 1.13);
			routeEdge.visible = cam.progress > 0;
			routeLine.visible = cam.progress > 0;
			routeEdge.geometry.dispose();
			routeLine.geometry.dispose();
			routeEdge.geometry = ribbon(cam.progress, 24 * scale, 1.2);
			routeLine.geometry = ribbon(cam.progress, 15 * scale, 2);
			// 같은 프레임은 언제 그려도 같은 구름이 나오게 시각으로만 움직인다
			clouds.localWeatherOffset.set(seconds * 0.0007, 0);
			(clouds as unknown as {frame: number}).frame = 0;
			for (let i = 0; i < passes; i++) {
				if (!alive()) return;
				// 구름이 쌓이는 동안에는 마무리 효과를 건너뛰어 시간을 아낀다
				const last = i === passes - 1;
				normalPass.enabled = i === 0;
				for (const pass of finishing) pass.enabled = last;
				composer.render(1 / 30);
				connect();
				if (passes > 1 && i % 5 === 4) await nextTick();
			}
		},
		dispose: () => {
			tiles.dispose();
			composer.dispose();
			renderer.dispose();
		},
	};
};

export const GangnamSkyFlight: React.FC<GangnamSkyFlightProps> = ({
	startLabel,
	endLabel,
	midLabel,
	distanceKm,
	duration,
	showStations,
	hour,
	cloudAmount,
	showWindows,
}) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const {isRendering} = useRemotionEnvironment();
	const {delayRender, continueRender, cancelRender} = useDelayRender();
	const canvas = useRef<HTMLCanvasElement>(null);
	const [world, setWorld] = useState<World | null>(null);
	const at = (sec: number) => Math.round(sec * fps);
	const cam = useMemo(() => skyCameraAt(frame / fps), [frame, fps]);

	useEffect(() => {
		const el = canvas.current;
		if (!el) return;
		const handle = delayRender('3D 도시와 하늘 불러오기', {timeoutInMilliseconds: 120000});
		let alive = true;
		let made: World | null = null;
		createWorld(el, hour, cloudAmount, showWindows)
			.then((w) => {
				made = w;
				if (alive) setWorld(w);
				else w.dispose();
				continueRender(handle);
			})
			.catch((e) => cancelRender(e));
		return () => {
			alive = false;
			made?.dispose();
			setWorld(null);
			continueRender(handle);
		};
	}, [cancelRender, cloudAmount, continueRender, delayRender, hour, showWindows]);

	useLayoutEffect(() => {
		if (!world) return;
		const handle = delayRender('3D 도시 그리기', {timeoutInMilliseconds: 120000});
		let alive = true;
		const run = async () => {
			// 미리보기는 먼저 빠르게 한 번 그리고, 멈춰 있으면 매끈하게 다시 그린다
			if (!isRendering) await world.draw(cam, frame / fps, 1, () => alive);
			await world.draw(cam, frame / fps, CLOUD_PASSES, () => alive);
			continueRender(handle);
		};
		run().catch((e) => cancelRender(e));
		return () => {
			alive = false;
			continueRender(handle);
		};
	}, [cam, cancelRender, continueRender, delayRender, fps, frame, isRendering, world]);

	const eye = useMemo(() => {
		const c = new THREE.PerspectiveCamera(FOV, W / H, 10, 400000);
		placeCamera(c, cam);
		return c;
	}, [cam]);
	const project = (p: LngLat) => {
		const v = toWorld(p);
		const depth = -v.clone().applyMatrix4(eye.matrixWorldInverse).z;
		if (depth < 150) return null;
		v.project(eye);
		return {x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, depth};
	};
	const marker = project(pointAt(cam.progress));
	const walked = lengths.filter((l) => l < cam.progress * TOTAL).length;
	const ghost = [...route.slice(0, walked), pointAt(cam.progress)]
		.map(project)
		.filter((p) => p !== null)
		.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
		.join(' ');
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
		<AbsoluteFill style={{backgroundColor: '#9DB9D3', fontFamily: FONT, overflow: 'hidden'}}>
			<canvas ref={canvas} width={W} height={H} style={{position: 'absolute', width: W, height: H}} />
			{cam.progress > 0 ? (
				<svg width={W} height={H} style={{position: 'absolute'}}>
					<polyline
						points={ghost}
						fill="none"
						stroke="#FF5A36"
						strokeWidth={7}
						strokeLinecap="round"
						strokeLinejoin="round"
						opacity={0.6}
					/>
				</svg>
			) : null}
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
			<Sequence name="이동 거리" layout="none" from={at(T.draw)} durationInFrames={at(T.outro - T.draw)}>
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
				건물: 국토교통부 GIS건물통합정보(브이월드) · © OpenFreeMap © OpenMapTiles · Data © OpenStreetMap
				contributors
			</div>
		</AbsoluteFill>
	);
};
