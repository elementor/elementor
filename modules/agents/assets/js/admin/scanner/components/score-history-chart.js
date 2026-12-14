import { useMemo, useState } from 'react';
import Box from '@elementor/ui/Box';
import Typography from '@elementor/ui/Typography';
import { __ } from '@wordpress/i18n';
import PropTypes from 'prop-types';

import {
	SCANNER_COLORS,
	SCORE_HISTORY_CHART,
} from '../scanner-constants';
import { buildAreaPath, buildMonotoneCubicPath, mapScoresToPoints } from '../score-history-path';

const MONTHS = [ 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec' ];
const MS_PER_DAY = 86400000;
const BAND_LOW_MAX = 30;
const BAND_MID_MAX = 80;

const formatAxisDate = ( value ) => {
	const date = new Date( value );

	if ( Number.isNaN( date.getTime() ) ) {
		return '';
	}

	return `${ MONTHS[ date.getUTCMonth() ] } ${ date.getUTCDate() }`;
};

const formatTooltipDate = ( value ) => {
	const date = new Date( value );

	if ( Number.isNaN( date.getTime() ) ) {
		return '';
	}

	return date.toLocaleDateString( undefined, {
		month: 'short',
		day: 'numeric',
		year: 'numeric',
		timeZone: 'UTC',
	} );
};

const bandColor = ( score ) => {
	if ( score <= BAND_LOW_MAX ) {
		return '#d63638';
	}

	if ( score <= BAND_MID_MAX ) {
		return '#d97706';
	}

	return '#00a32a';
};

const getXTicks = ( points ) => {
	if ( points.length <= 1 ) {
		return points;
	}

	const start = new Date( points[ 0 ].scannedAt ).getTime();
	const end = new Date( points[ points.length - 1 ].scannedAt ).getTime();
	const days = Math.max( 1, Math.round( ( end - start ) / MS_PER_DAY ) );
	let step = 7;

	if ( days > 100 ) {
		step = 28;
	} else if ( days > 50 ) {
		step = 14;
	}

	const ticks = [ points[ 0 ] ];
	let lastShown = start;

	points.slice( 1, -1 ).forEach( ( point ) => {
		const time = new Date( point.scannedAt ).getTime();

		if ( time - lastShown >= step * MS_PER_DAY ) {
			ticks.push( point );
			lastShown = time;
		}
	} );

	ticks.push( points[ points.length - 1 ] );

	return ticks;
};

export const ScoreHistoryChart = ( { points, average, width = 640 } ) => {
	const [ activeIndex, setActiveIndex ] = useState( -1 );
	const { height, plotLeft, plotRightGutter, yTop, yBottom, dateLabelY, yTicks } = SCORE_HISTORY_CHART;
	const plotRight = Math.max( plotLeft + 40, width - plotRightGutter );
	const plotWidth = plotRight - plotLeft;

	const mapped = useMemo( () => {
		const scores = points.map( ( point ) => point.score );
		const coords = mapScoresToPoints( scores, {
			x0: plotLeft,
			x1: plotRight,
			y0: yBottom,
			y1: yTop,
		} );

		return points.map( ( point, index ) => ( {
			...point,
			...coords[ index ],
		} ) );
	}, [ points, plotLeft, plotRight, yBottom, yTop ] );

	const linePath = useMemo(
		() => buildMonotoneCubicPath( mapped ),
		[ mapped ],
	);
	const areaPath = useMemo(
		() => buildAreaPath( linePath, plotLeft, plotRight, yBottom ),
		[ linePath, plotLeft, plotRight, yBottom ],
	);
	const xTicks = useMemo( () => getXTicks( mapped ), [ mapped ] );
	const averageY = null === average || undefined === average
		? null
		: yBottom - ( ( Number( average ) / 100 ) * ( yBottom - yTop ) );
	const active = activeIndex >= 0 ? mapped[ activeIndex ] : null;

	const nearestIndex = ( clientX, target ) => {
		const rect = target.getBoundingClientRect();
		const ratio = ( clientX - rect.left ) / ( rect.width || 1 );
		const x = plotLeft + ( ratio * plotWidth );
		let best = 0;
		let bestDistance = Number.POSITIVE_INFINITY;

		mapped.forEach( ( point, index ) => {
			const distance = Math.abs( point.x - x );

			if ( distance < bestDistance ) {
				best = index;
				bestDistance = distance;
			}
		} );

		return best;
	};

	if ( 0 === mapped.length ) {
		return null;
	}

	return (
		<Box
			position="relative"
			width="100%"
			height={ height }
			onMouseLeave={ () => setActiveIndex( -1 ) }
			role="img"
			aria-label={ __( 'Readiness score over time', 'elementor' ) }
		>
			<svg width="100%" height={ height } viewBox={ `0 0 ${ width } ${ height }` } preserveAspectRatio="none">
				<defs>
					<linearGradient id="e-score-history-fill" gradientUnits="userSpaceOnUse" x1="0" y1={ yTop } x2="0" y2={ yBottom }>
						<stop offset="0" stopColor={ SCANNER_COLORS.scoreHistoryFill } />
						<stop offset="1" stopColor="#ffffff" />
					</linearGradient>
				</defs>
				{ yTicks.map( ( tick ) => {
					const y = yBottom - ( ( tick / 100 ) * ( yBottom - yTop ) );

					return (
						<g key={ tick }>
							<text x="0" y={ y + 4 } fill="#69727d" fontSize="12">{ tick }</text>
							{ 0 !== tick && (
								<line
									x1={ plotLeft }
									x2={ plotRight }
									y1={ y }
									y2={ y }
									stroke={ SCANNER_COLORS.scoreHistoryGrid }
								/>
							) }
						</g>
					);
				} ) }
				{ xTicks.map( ( tick ) => (
					<text
						key={ `${ tick.scannedAt }-${ tick.x }` }
						x={ tick.x }
						y={ dateLabelY }
						textAnchor="middle"
						fill="#69727d"
						fontSize="12"
					>
						{ formatAxisDate( tick.scannedAt ) }
					</text>
				) ) }
				{ linePath && (
					<>
						<path d={ areaPath } fill="url(#e-score-history-fill)" fillOpacity="0.85" />
						<path
							d={ linePath }
							fill="none"
							stroke={ SCANNER_COLORS.scoreHistoryLine }
							strokeWidth="2"
							strokeLinejoin="round"
							strokeLinecap="round"
						/>
					</>
				) }
				{ null !== averageY && (
					<line
						x1={ plotLeft }
						x2={ plotRight }
						y1={ averageY }
						y2={ averageY }
						stroke={ SCANNER_COLORS.scoreHistoryAverage }
						strokeWidth="1"
						strokeDasharray="2 2"
					/>
				) }
				{ mapped.map( ( point ) => (
					<circle
						key={ point.scannedAt }
						cx={ point.x }
						cy={ point.y }
						r="2.5"
						fill={ SCANNER_COLORS.scoreHistoryLine }
						stroke="#fff"
						strokeWidth="1"
					/>
				) ) }
				{ active && (
					<>
						<line
							x1={ active.x }
							x2={ active.x }
							y1={ yTop }
							y2={ yBottom }
							stroke={ SCANNER_COLORS.scoreHistoryGuide }
						/>
						<circle
							cx={ active.x }
							cy={ active.y }
							r="3.5"
							fill={ SCANNER_COLORS.scoreHistoryDot }
							stroke="#fff"
							strokeWidth="1.5"
						/>
					</>
				) }
				<rect
					x={ plotLeft }
					y={ yTop }
					width={ plotWidth }
					height={ yBottom - yTop }
					fill="transparent"
					onMouseMove={ ( event ) => setActiveIndex( nearestIndex( event.clientX, event.currentTarget ) ) }
				/>
			</svg>
			{ active && (
				<Box
					position="absolute"
					left={ Math.min( Math.max( active.x - 60, 8 ), width - 140 ) }
					top={ Math.max( active.y - 64, 8 ) }
					bgcolor="background.paper"
					borderRadius={ 1 }
					boxShadow={ 2 }
					px={ 1.5 }
					py={ 1 }
					display="flex"
					alignItems="center"
					gap={ 1 }
					pointerEvents="none"
					zIndex={ 2 }
				>
					<Box width={ 10 } height={ 10 } borderRadius="50%" bgcolor={ bandColor( active.score ) } flexShrink={ 0 } />
					<Box>
						<Typography variant="body2" color="text.tertiary">{ formatTooltipDate( active.scannedAt ) }</Typography>
						<Typography variant="body2" color="text.primary">
							{ `${ Math.round( active.score ) } / 100` }
						</Typography>
					</Box>
				</Box>
			) }
		</Box>
	);
};

ScoreHistoryChart.propTypes = {
	points: PropTypes.arrayOf( PropTypes.shape( {
		scannedAt: PropTypes.string.isRequired,
		score: PropTypes.number.isRequired,
	} ) ).isRequired,
	average: PropTypes.number,
	width: PropTypes.number,
};
