import {getRemotionEnvironment, type CalculateMetadataFunction} from 'remotion';

export type Kind =
	| 'clear'
	| 'partly'
	| 'cloudy'
	| 'rain'
	| 'snow'
	| 'storm'
	| 'fog';

export type WeatherData = {
	readonly place: string;
	readonly isFallback: boolean;
	readonly dateLabel: string;
	readonly timeLabel: string;
	readonly kind: Kind;
	readonly night: boolean;
	readonly desc: string;
	readonly temp: number;
	readonly feels: number;
	readonly humidity: number;
	readonly wind: number;
	// 어제부터 7일. 0번이 어제, 1번이 오늘
	readonly days: readonly {
		readonly label: string;
		readonly weekday: string;
		readonly date: string;
		readonly kind: Kind;
		readonly high: number;
		readonly low: number;
		readonly pop: number;
	}[];
};

type TextGroup = Readonly<Record<string, string>>;

// 날씨에 따라 바뀌는 이름만 Default Props에서 고친다.
// 나머지 글자는 화면에서 해당 글자를 선택해 고친다
export type WeatherVideoProps = {
	readonly 지역이름: string;
	readonly 날씨이름: TextGroup;
	// 비워 두면 현재 위치를 찾는다. 숫자를 넣으면 그 위치로 고정된다
	readonly lat: number | null;
	readonly lon: number | null;
	// 아래 둘은 날씨를 받아 자동으로 채운다
	readonly data?: WeatherData | null;
	readonly error?: string | null;
};

const CITY_HALL = {lat: 37.5665, lon: 126.978};
const API = 'https://api.openweathermap.org';

// 위치 허용 창에 답할 시간을 준다. 영상으로 뽑을 때는 물어볼 수 없어 바로 넘어간다
const findLocation = () =>
	new Promise<{lat: number; lon: number} | null>((resolve) => {
		if (
			getRemotionEnvironment().isRendering ||
			typeof navigator === 'undefined' ||
			!navigator.geolocation
		) {
			resolve(null);
			return;
		}
		const timer = setTimeout(() => resolve(null), 20000);
		navigator.geolocation.getCurrentPosition(
			(p) => {
				clearTimeout(timer);
				resolve({lat: p.coords.latitude, lon: p.coords.longitude});
			},
			() => {
				clearTimeout(timer);
				resolve(null);
			},
			{timeout: 15000, maximumAge: 600000},
		);
	});

const describe = (id: number): {kind: Kind; desc: string} => {
	if (id < 300) return {kind: 'storm', desc: '천둥번개'};
	if (id < 400) return {kind: 'rain', desc: '이슬비'};
	if (id === 500) return {kind: 'rain', desc: '약한 비'};
	if (id === 511) return {kind: 'rain', desc: '어는 비'};
	if (id >= 520 && id < 600) return {kind: 'rain', desc: '소나기'};
	if (id > 501 && id < 600) return {kind: 'rain', desc: '강한 비'};
	if (id < 600) return {kind: 'rain', desc: '비'};
	if (id >= 611 && id <= 616) return {kind: 'snow', desc: '진눈깨비'};
	if (id === 600) return {kind: 'snow', desc: '약한 눈'};
	if (id === 602 || id === 622) return {kind: 'snow', desc: '많은 눈'};
	if (id < 700) return {kind: 'snow', desc: '눈'};
	if (id === 731 || id === 751 || id === 761)
		return {kind: 'fog', desc: '먼지 많음'};
	if (id < 800) return {kind: 'fog', desc: '안개'};
	if (id === 800) return {kind: 'clear', desc: '맑음'};
	if (id === 801) return {kind: 'partly', desc: '구름 조금'};
	if (id === 802) return {kind: 'partly', desc: '구름 많음'};
	return {kind: 'cloudy', desc: '흐림'};
};

// 일주일 예보(Open-Meteo)가 쓰는 WMO 날씨 번호
const kindFromWmo = (code: number): Kind => {
	if (code <= 1) return 'clear';
	if (code === 2) return 'partly';
	if (code === 3) return 'cloudy';
	if (code <= 48) return 'fog';
	if (code >= 95) return 'storm';
	if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
	return 'rain';
};

// OpenWeatherMap 무료 정보에는 지난 날씨가 없어 일주일치는 Open-Meteo에서 받는다.
// 위치는 약 1km 단위로 줄여서 보낸다
const getWeek = async (
	lat: number,
	lon: number,
): Promise<WeatherData['days']> => {
	const res = await fetch(
		`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}` +
			'&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
			'&timezone=auto&past_days=1&forecast_days=6',
	);
	if (!res.ok) throw new Error('일주일 날씨를 받지 못했어요');
	const {daily} = await res.json();
	return daily.time.map((iso: string, i: number) => {
		const d = new Date(`${iso}T00:00:00Z`);
		const weekday = '일월화수목금토'[d.getUTCDay()];
		return {
			label: i === 0 ? '어제' : i === 1 ? '오늘' : weekday,
			weekday: `${weekday}요일`,
			date: `${d.getUTCMonth() + 1}/${d.getUTCDate()}`,
			kind: kindFromWmo(daily.weather_code[i]),
			high: daily.temperature_2m_max[i],
			low: daily.temperature_2m_min[i],
			pop: daily.precipitation_probability_max[i] ?? 0,
		};
	});
};

const loadWeather = async (
	fixedLat: number | null,
	fixedLon: number | null,
): Promise<WeatherData> => {
	const key = process.env.OPENWEATHER_API_KEY;
	if (!key) throw new Error('.env에 날씨 키가 없어요');

	const fixed =
		fixedLat !== null && fixedLon !== null
			? {lat: fixedLat, lon: fixedLon}
			: null;
	const found = fixed ?? (await findLocation());
	const {lat, lon} = found ?? CITY_HALL;

	const get = async (path: string) => {
		const res = await fetch(
			`${API}${path}?lat=${lat}&lon=${lon}&units=metric&appid=${key}`,
		);
		if (res.status === 401) throw new Error('날씨 키를 확인해 주세요');
		if (!res.ok) throw new Error('잠시 후 다시 열어 주세요');
		return res.json();
	};
	const [now, days, places] = await Promise.all([
		get('/data/2.5/weather'),
		getWeek(lat, lon),
		found ? get('/geo/1.0/reverse').catch(() => []) : Promise.resolve([]),
	]);

	const local = (dt: number) => new Date((dt + now.timezone) * 1000);
	const two = (n: number) => String(n).padStart(2, '0');
	const d = local(now.dt);
	const current = describe(now.weather[0].id);

	const data: WeatherData = {
		place: found
			? (places[0]?.local_names?.ko ?? places[0]?.name ?? now.name ?? '현재 위치')
			: '서울시청',
		isFallback: !found,
		dateLabel: `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${'일월화수목금토'[d.getUTCDay()]}요일`,
		timeLabel: `${two(d.getUTCHours())}:${two(d.getUTCMinutes())} 기준`,
		...current,
		night: now.dt < now.sys.sunrise || now.dt >= now.sys.sunset,
		temp: now.main.temp,
		feels: now.main.feels_like,
		humidity: now.main.humidity,
		wind: now.wind.speed,
		days,
	};
	return data;
};

// 글자를 고칠 때마다 위치와 날씨를 다시 묻지 않도록 10분 동안 기억한다
let saved: {
	readonly key: string;
	readonly at: number;
	readonly result: Promise<WeatherData>;
} | null = null;

export const calculateWeather: CalculateMetadataFunction<
	WeatherVideoProps
> = async ({props}) => {
	const key = `${props.lat},${props.lon}`;
	if (!saved || saved.key !== key || Date.now() - saved.at > 600000) {
		saved = {
			key,
			at: Date.now(),
			result: loadWeather(props.lat, props.lon),
		};
	}
	try {
		return {props: {...props, data: await saved.result, error: null}};
	} catch (err) {
		saved = null;
		const known = err instanceof Error && /[가-힣]/.test(err.message);
		return {
			props: {
				...props,
				data: null,
				error: known ? (err as Error).message : '인터넷 연결을 확인해 주세요',
			},
		};
	}
};
