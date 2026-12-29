// Remotion Elements의 "Wiggling Callout"을 한글 글꼴과 색, 반복 흔들림에 맞게 고친 것
// https://www.remotion.dev/elements/commerce/product-discount-callout/
import {makeCallout} from '@remotion/shapes';
import React from 'react';
import {
	Easing,
	Interactive,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
	type InteractiveTransformProps,
} from 'remotion';

type CalloutProps = InteractiveTransformProps & {
	readonly discount: number;
	readonly color?: string;
	readonly textColor?: string;
};

const WIDTH = 560;
const HEIGHT = 230;
const POINTER = 56;

const ProductDiscountCalloutInner: React.FC<CalloutProps> = ({
	style,
	discount,
	color = '#E2B867',
	textColor = '#2A1710',
}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const callout = makeCallout({
		width: WIDTH,
		height: HEIGHT,
		pointerLength: POINTER,
		pointerBaseWidth: 96,
		pointerPosition: 0.32,
		pointerDirection: 'down',
		cornerRadius: 44,
	});
	const pop = spring({frame, fps, config: {damping: 13}});
	const count = Math.round(
		interpolate(frame, [0, 16], [0, discount], {
			easing: Easing.out(Easing.cubic),
			extrapolateRight: 'clamp',
		}),
	);

	return (
		<Interactive.Div
			name="할인 말풍선"
			style={{
				position: 'absolute',
				left: 130,
				top: 150,
				width: WIDTH,
				height: HEIGHT + POINTER,
				...style,
			}}
		>
			<div
				style={{
					width: '100%',
					height: '100%',
					scale: String(pop),
					// 1.4초마다 한 번씩 다시 흔들린다
					rotate: interpolate(
						frame % 42,
						[8, 15, 22, 28, 34],
						['0deg', '10deg', '-7deg', '3deg', '0deg'],
						{
							easing: Easing.inOut(Easing.quad),
							extrapolateLeft: 'clamp',
							extrapolateRight: 'clamp',
						},
					),
					transformOrigin: '32% 100%',
				}}
			>
				<svg
					width={callout.width}
					height={callout.height}
					viewBox={`0 0 ${callout.width} ${callout.height}`}
					style={{position: 'absolute', overflow: 'visible'}}
				>
					<path d={callout.path} fill={color} />
				</svg>
				<div
					style={{
						position: 'relative',
						height: HEIGHT,
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						gap: 18,
						color: textColor,
						fontWeight: 900,
						lineHeight: 1,
						whiteSpace: 'nowrap',
						fontVariantNumeric: 'tabular-nums',
					}}
				>
					<span style={{fontSize: 150, letterSpacing: -6}}>{count}%</span>
					<span style={{fontSize: 80, letterSpacing: -2, paddingTop: 44}}>할인</span>
				</div>
			</div>
		</Interactive.Div>
	);
};

export const ProductDiscountCallout = Interactive.create({
	Component: ProductDiscountCalloutInner,
	componentName: '<ProductDiscountCallout>',
});
