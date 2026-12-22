import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import Box from '@elementor/ui/Box';
import Typography from '@elementor/ui/Typography';
import { __, _n, sprintf } from '@wordpress/i18n';
import PropTypes from 'prop-types';

import {
	SCANNER_COLORS,
	SCORE_HISTORY_CHART,
	SCORE_RING_GRADIENTS,
} from '../scanner-constants';
import { getScoreTier, READINESS_SCORE_MAX } from '../scanner-score';
import { buildAreaPath, buildMonotoneCubicPath, mapScoresToPoints } from '../score-history-path';

const MONTHS = [ 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec' ];
const AXIS_TEXT_BASELINE_OFFSET = 4;

export const formatShortDate = ( value ) => {
	const date = new Date( value );

	if ( Number.isNaN( date.getTime() ) ) {
		return '';
	}

	return `${ MONTHS[ date.getUTCMonth() ] } ${ date.getUTCDate() }`;
};

export const formatTime = ( value ) => {
	const date = new Date( value );

	if ( Number.isNaN( date.getTime() ) ) {
		return '';
	}

	return `${ String( date.getUTCHours() ).padStart( 2, '0' ) }:${ String( date.getUTCMinutes() ).padStart( 2, '0' ) }`;
};

const getScoreColor = ( score ) => SCORE_RING_GRADIENTS[ getScoreTier( score ) ].from;

export const groupScansByDay = ( points ) => {
	const days = new Map();

	points.forEach( ( point ) => {
		const dayKey = new Date( point.scannedAt ).toISOString().slice( 0, 10 );
		const scans = days.get( dayKey ) ?? [];

		scans.push( point );
		days.set( dayKey, scans );
	} );

	return [ ...days.values() ].map( ( scans ) => ( { ...scans[ scans.length - 1 ], scans } ) );
};

const useContainerWidth = () => {
	const ref = useRef( null );
	const [ width, setWidth ] = useState( 0 );

	useLayoutEffect( () => {
		const element = ref.current;

		if ( ! element ) {
			return undefined;
		}

		const measure = () => setWidth( element.getBoundingClientRect().width );

		measure();

		if ( 'undefined' === typeof ResizeObserver ) {
			return undefined;
		}

		const observer = new ResizeObserver( measure );
		observer.observe( element );

		return () => observer.disconnect();
	}, [] );

	return [ ref, width || SCORE_HISTORY_CHART.fallbackWidth ];
};

export const getXTicks = ( points, minSpacing ) => {
	const ticks = [];

	points.forEach( ( point, index ) => {
		const previous = ticks[ ticks.length - 1 ];
		const isLast = index === points.length - 1;

		if ( ! previous || point.x - previous.x >= minSpacing ) {
			ticks.push( point );
			return;
		}

		if ( isLast && ticks.length > 1 ) {
			ticks[ ticks.length - 1 ] = point;
		}
	} );

	return ticks;
};

export const getTickAnchor = ( x, width ) => {
	const { tickLabelHalfWidth } = SCORE_HISTORY_CHART;

	if ( x - tickLabelHalfWidth < 0 ) {
		return 'start';
	}

	if ( x + tickLabelHalfWidth > width ) {
		return 'end';
	}

	return 'middle';
};

const scoreToY = ( score ) => {
	const { yTop, yBottom } = SCORE_HISTORY_CHART;

	return yBottom - ( ( score / READINESS_SCORE_MAX ) * ( yBottom - yTop ) );
};

const ScoreHistoryTooltip = ( { point, chartWidth } ) => {
	const {
		tooltipGap,
		tooltipArrowWidth,
		tooltipArrowHeight,
		tooltipWidth,
		tooltipStatusSlot,
		tooltipStatusDot,
		tooltipScansWidth,
	} = SCORE_HISTORY_CHART;
	const hasMultipleScans = point.scans.length > 1;
	const width = hasMultipleScans ? tooltipWidth + tooltipScansWidth : tooltipWidth;
	const isFlipped = point.x + tooltipGap + width > chartWidth;
	const horizontalPosition = isFlipped
		? { right: chartWidth - point.x + tooltipGap }
		: { left: point.x + tooltipGap };

	return (
		<Box
			position="absolute"
			top={ point.y }
			display="flex"
			flexDirection={ isFlipped ? 'row-reverse' : 'row' }
			alignItems="center"
			minWidth={ tooltipWidth }
			zIndex={ 2 }
			sx={ {
				...horizontalPosition,
				transform: 'translateY(-50%)',
				filter: SCANNER_COLORS.scoreHistoryTooltipShadow,
				pointerEvents: 'none',
			} }
		>
			<Box
				component="svg"
				width={ tooltipArrowWidth }
				height={ tooltipArrowHeight }
				viewBox={ `0 0 ${ tooltipArrowWidth } ${ tooltipArrowHeight }` }
				flexShrink={ 0 }
				sx={ { display: 'block', transform: isFlipped ? 'scaleX(-1)' : 'none' } }
			>
				<path d={ `M0 ${ tooltipArrowHeight / 2 }L${ tooltipArrowWidth } 0V${ tooltipArrowHeight }Z` } fill="#fff" />
			</Box>
			<Box
				flex={ 1 }
				bgcolor="background.paper"
				borderRadius="8px"
				pt={ 2 }
				pr={ 2 }
				pb={ 1.5 }
				pl={ 1 }
				display="flex"
				alignItems="center"
				gap={ 0.5 }
			>
				<Box
					width={ tooltipStatusSlot }
					height={ tooltipStatusSlot }
					display="flex"
					alignItems="center"
					justifyContent="center"
					flexShrink={ 0 }
				>
					<Box
						width={ tooltipStatusDot }
						height={ tooltipStatusDot }
						borderRadius="50%"
						bgcolor={ getScoreColor( point.score ) }
					/>
				</Box>
				<Box>
					<Typography variant="body2" color="text.tertiary" whiteSpace="nowrap">
						{ hasMultipleScans
							? sprintf(
								/* Translators: 1: Short date, 2: Number of scans on that day. */
								_n( '%1$s · %2$d scan', '%1$s · %2$d scans', point.scans.length, 'elementor' ),
								formatShortDate( point.scannedAt ),
								point.scans.length,
							)
							: formatShortDate( point.scannedAt ) }
					</Typography>
					<Typography variant="subtitle1" color="text.primary" whiteSpace="nowrap">
						{ `${ Math.round( point.score ) } / ${ READINESS_SCORE_MAX }` }
					</Typography>
					{ hasMultipleScans && (
						<Box mt={ 1 } pt={ 1 } borderTop={ 1 } borderColor="divider" minWidth={ tooltipScansWidth }>
							{ [ ...point.scans ].reverse().map( ( scan ) => (
								<Box key={ scan.scannedAt } display="flex" justifyContent="space-between" gap={ 2 }>
									<Typography variant="caption" color="text.tertiary">
										{ formatTime( scan.scannedAt ) }
									</Typography>
									<Typography variant="caption" color="text.secondary">
										{ Math.round( scan.score ) }
									</Typography>
								</Box>
							) ) }
						</Box>
					) }
				</Box>
			</Box>
		</Box>
	);
};

ScoreHistoryTooltip.propTypes = {
	point: PropTypes.shape( {
		x: PropTypes.number.isRequired,
		y: PropTypes.number.isRequired,
		score: PropTypes.number.isRequired,
		scannedAt: PropTypes.string.isRequired,
		scans: PropTypes.arrayOf( PropTypes.shape( {
			scannedAt: PropTypes.string.isRequired,
			score: PropTypes.number.isRequired,
		} ) ).isRequired,
	} ).isRequired,
	chartWidth: PropTypes.number.isRequired,
};

export const ScoreHistoryChart = ( { points } ) => {
	const [ containerRef, width ] = useContainerWidth();
	const [ activeIndex, setActiveIndex ] = useState( -1 );
	const {
		height,
		axisLabelWidth,
		plotLeft,
		plotRightGutter,
		gridRightGutter,
		yTop,
		yBottom,
		dateLabelY,
		axisFontSize,
		yTicks,
		minTickSpacing,
		lineWidth,
		areaOpacity,
		areaGradientTopOffset,
		areaGradientBottomOffset,
		pointDotRadius,
		hoverDotRadius,
		hoverDotStroke,
	} = SCORE_HISTORY_CHART;
	const plotRight = Math.max( plotLeft + minTickSpacing, width - plotRightGutter );
	const gridRight = Math.max( plotLeft, width - gridRightGutter );

	const mapped = useMemo( () => {
		const days = groupScansByDay( points );
		const coords = mapScoresToPoints( days.map( ( day ) => day.score ), {
			x0: plotLeft,
			x1: plotRight,
			y0: yBottom,
			y1: yTop,
		} );

		return days.map( ( day, index ) => ( { ...day, ...coords[ index ] } ) );
	}, [ points, plotLeft, plotRight, yBottom, yTop ] );

	const linePath = useMemo( () => buildMonotoneCubicPath( mapped ), [ mapped ] );
	const areaPath = useMemo(
		() => buildAreaPath( linePath, plotLeft, plotRight, yBottom ),
		[ linePath, plotLeft, plotRight, yBottom ],
	);
	const xTicks = useMemo( () => getXTicks( mapped, minTickSpacing ), [ mapped, minTickSpacing ] );

	const findNearestIndex = ( clientX, target ) => {
		const x = plotLeft + ( clientX - target.getBoundingClientRect().left );
		let nearest = 0;

		mapped.forEach( ( point, index ) => {
			if ( Math.abs( point.x - x ) < Math.abs( mapped[ nearest ].x - x ) ) {
				nearest = index;
			}
		} );

		return nearest;
	};

	const active = mapped[ activeIndex ] ?? null;

	return (
		<Box
			ref={ containerRef }
			position="relative"
			width="100%"
			height={ height }
			onMouseLeave={ () => setActiveIndex( -1 ) }
			role="img"
			aria-label={ __( 'Readiness score over time', 'elementor' ) }
		>
			<svg width={ width } height={ height } viewBox={ `0 0 ${ width } ${ height }` } style={ { display: 'block', overflow: 'visible' } }>
				<defs>
					<linearGradient
						id="e-score-history-fill"
						gradientUnits="userSpaceOnUse"
						x1="0"
						y1={ yTop - areaGradientTopOffset }
						x2="0"
						y2={ yBottom + areaGradientBottomOffset }
					>
						<stop offset="0" stopColor={ SCANNER_COLORS.scoreHistoryFill } />
						<stop offset="1" stopColor="#fff" />
					</linearGradient>
				</defs>
				{ yTicks.map( ( tick ) => {
					const y = scoreToY( tick );

					return (
						<g key={ tick }>
							<text
								x="0"
								y={ y + AXIS_TEXT_BASELINE_OFFSET }
								fill={ SCANNER_COLORS.scoreHistoryAxisText }
								fontSize={ axisFontSize }
							>
								{ tick }
							</text>
							{ 0 !== tick && (
								<line
									x1={ axisLabelWidth }
									x2={ gridRight }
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
						textAnchor={ getTickAnchor( tick.x, width ) }
						fill={ SCANNER_COLORS.scoreHistoryAxisText }
						fontSize={ axisFontSize }
					>
						{ formatShortDate( tick.scannedAt ) }
					</text>
				) ) }
				{ linePath && (
					<>
						<path d={ areaPath } fill="url(#e-score-history-fill)" fillOpacity={ areaOpacity } />
						<path
							d={ linePath }
							fill="none"
							stroke={ SCANNER_COLORS.scoreHistoryLine }
							strokeWidth={ lineWidth }
						/>
					</>
				) }
				{ mapped.map( ( point ) => (
					<circle
						key={ point.scannedAt }
						cx={ point.x }
						cy={ point.y }
						r={ pointDotRadius }
						fill={ SCANNER_COLORS.scoreHistoryDot }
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
							strokeLinecap="round"
						/>
						<circle
							cx={ active.x }
							cy={ active.y }
							r={ hoverDotRadius }
							fill={ SCANNER_COLORS.scoreHistoryDot }
							stroke="#fff"
							strokeWidth={ hoverDotStroke }
						/>
					</>
				) }
				<rect
					x={ plotLeft }
					y={ yTop }
					width={ plotRight - plotLeft }
					height={ yBottom - yTop }
					fill="transparent"
					data-testid="score-history-hover-area"
					onMouseMove={ ( event ) => setActiveIndex( findNearestIndex( event.clientX, event.currentTarget ) ) }
				/>
			</svg>
			{ active && <ScoreHistoryTooltip point={ active } chartWidth={ width } /> }
		</Box>
	);
};

ScoreHistoryChart.propTypes = {
	points: PropTypes.arrayOf( PropTypes.shape( {
		scannedAt: PropTypes.string.isRequired,
		score: PropTypes.number.isRequired,
	} ) ).isRequired,
};
