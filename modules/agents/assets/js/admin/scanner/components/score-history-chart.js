import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Box from '@elementor/ui/Box';
import Button from '@elementor/ui/Button';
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

const TOOLTIP_LIST_BORDER = 'rgba(0, 0, 0, 0.08)';
const TOOLTIP_SCROLL_THUMB = 'rgba(0, 0, 0, 0.18)';
const TOOLTIP_SCROLL_THUMB_HOVER = 'rgba(0, 0, 0, 0.32)';

const getScansNewestFirst = ( scans ) => [ ...scans ].sort(
	( left, right ) => Date.parse( right.scannedAt ) - Date.parse( left.scannedAt ),
);

const useScrollListFade = ( isExpanded, visibleScanCount ) => {
	const listRef = useRef( null );
	const [ showFade, setShowFade ] = useState( false );

	const updateScrollFade = useCallback( () => {
		const list = listRef.current;

		if ( ! list || ! isExpanded ) {
			setShowFade( false );
			return;
		}

		const overflows = list.scrollHeight > list.clientHeight + 2;
		const atBottom = list.scrollTop + list.clientHeight >= list.scrollHeight - 2;

		setShowFade( overflows && ! atBottom );
	}, [ isExpanded ] );

	useLayoutEffect( () => {
		updateScrollFade();
	}, [ isExpanded, visibleScanCount, updateScrollFade ] );

	return { listRef, showFade, updateScrollFade };
};

const ScoreHistoryTooltip = ( { point, chartWidth } ) => {
	const [ showAllScans, setShowAllScans ] = useState( false );
	const {
		tooltipGap,
		tooltipArrowWidth,
		tooltipArrowHeight,
		tooltipArrowMarginTop,
		tooltipMinWidth,
		tooltipStatusSlot,
		tooltipStatusDot,
		tooltipStatusSwatchOffsetTop,
		tooltipStatusDotGap,
		tooltipScansWidth,
		tooltipScansCollapsedVisibleCount,
		tooltipScansToggleMinCount,
		tooltipScansRowGap,
		tooltipScansExpandedScrollMaxHeight,
		tooltipScansScrollFadeHeight,
	} = SCORE_HISTORY_CHART;
	const hasMultipleScans = point.scans.length > 1;
	const scansNewestFirst = getScansNewestFirst( point.scans );
	const hasManyScans = point.scans.length >= tooltipScansToggleMinCount;
	const isExpanded = hasManyScans && showAllScans;
	const visibleScans = isExpanded || ! hasManyScans
		? scansNewestFirst
		: scansNewestFirst.slice( 0, tooltipScansCollapsedVisibleCount );
	const { listRef, showFade, updateScrollFade } = useScrollListFade( isExpanded, visibleScans.length );
	const estimatedTooltipWidth = hasMultipleScans ? tooltipMinWidth + tooltipScansWidth : tooltipMinWidth;
	const isFlipped = point.x + tooltipGap + estimatedTooltipWidth > chartWidth;
	const horizontalPosition = isFlipped
		? { right: chartWidth - point.x + tooltipGap }
		: { left: point.x + tooltipGap };
	const singleScan = ! hasMultipleScans && point.scans[ 0 ];
	const arrowTipOffset = tooltipArrowMarginTop + ( tooltipArrowHeight / 2 );

	useLayoutEffect( () => {
		setShowAllScans( false );
	}, [ point.scannedAt ] );

	useLayoutEffect( () => {
		if ( listRef.current ) {
			listRef.current.scrollTop = 0;
		}
		updateScrollFade();
	}, [ isExpanded, point.scannedAt, visibleScans.length, updateScrollFade ] );

	return (
		<Box
			position="absolute"
			top={ point.y - arrowTipOffset }
			display="flex"
			flexDirection={ isFlipped ? 'row-reverse' : 'row' }
			alignItems="flex-start"
			minWidth={ tooltipMinWidth }
			zIndex={ 2 }
			sx={ {
				...horizontalPosition,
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
				sx={ {
					display: 'block',
					mt: `${ tooltipArrowMarginTop }px`,
					transform: isFlipped ? 'scaleX(-1)' : 'none',
				} }
			>
				<path d={ `M0 ${ tooltipArrowHeight / 2 }L${ tooltipArrowWidth } 0V${ tooltipArrowHeight }Z` } fill="#fff" />
			</Box>
			<Box
				bgcolor="background.paper"
				borderRadius="8px"
				pt={ 1.5 }
				pr={ 1.75 }
				pb={ 1.25 }
				pl={ 1 }
				minWidth={ tooltipMinWidth }
				sx={ { pointerEvents: 'auto' } }
			>
				<Box display="flex" alignItems="flex-start" sx={ { gap: `${ tooltipStatusDotGap }px` } }>
					<Box
						width={ tooltipStatusSlot }
						height={ tooltipStatusSlot }
						display="flex"
						alignItems="center"
						justifyContent="center"
						flexShrink={ 0 }
						sx={ { mt: `${ tooltipStatusSwatchOffsetTop }px` } }
					>
						<Box
							width={ tooltipStatusDot }
							height={ tooltipStatusDot }
							borderRadius="50%"
							bgcolor={ getScoreColor( point.score ) }
						/>
					</Box>
					<Box flex={ 1 } minWidth={ 0 }>
						<Typography variant="body2" color="text.tertiary" whiteSpace="nowrap">
							{ hasMultipleScans
								? sprintf(
									/* Translators: 1: Short date, 2: Number of scans on that day. */
									_n( '%1$s · %2$d scan', '%1$s · %2$d scans', point.scans.length, 'elementor' ),
									formatShortDate( point.scannedAt ),
									point.scans.length,
								)
								: singleScan
									? sprintf(
										/* Translators: 1: Short date, 2: Scan time (HH:MM). */
										__( '%1$s · Scan · %2$s', 'elementor' ),
										formatShortDate( point.scannedAt ),
										formatTime( singleScan.scannedAt ),
									)
									: formatShortDate( point.scannedAt ) }
						</Typography>
						<Typography
							variant={ hasMultipleScans ? 'subtitle1' : 'body2' }
							color="text.primary"
							whiteSpace="nowrap"
							sx={ hasMultipleScans
								? { fontSize: 20, fontWeight: 600, lineHeight: '26px', letterSpacing: '0.15px', mt: 0.25 }
								: undefined }
						>
							{ `${ Math.round( point.score ) } / ${ READINESS_SCORE_MAX }` }
						</Typography>
						{ hasMultipleScans && (
							<Box mt={ 0.75 } pt={ 0.75 } minWidth={ tooltipScansWidth } sx={ { borderTop: `1px solid ${ TOOLTIP_LIST_BORDER }` } }>
								<Box position="relative">
									<Box
										ref={ listRef }
										tabIndex={ isExpanded ? 0 : undefined }
										aria-label={ __( 'Scans for this day', 'elementor' ) }
										display="flex"
										flexDirection="column"
										onScroll={ updateScrollFade }
										sx={ {
											gap: `${ tooltipScansRowGap }px`,
											...( isExpanded && {
												maxHeight: `${ tooltipScansExpandedScrollMaxHeight }px`,
												overflowY: 'auto',
												overscrollBehavior: 'contain',
												pr: 1.25,
												scrollbarWidth: 'thin',
												scrollbarColor: `${ TOOLTIP_SCROLL_THUMB } transparent`,
												'&::-webkit-scrollbar': { width: '5px' },
												'&::-webkit-scrollbar-track': { background: 'transparent' },
												'&::-webkit-scrollbar-thumb': {
													background: TOOLTIP_SCROLL_THUMB,
													borderRadius: '3px',
												},
												'&:hover::-webkit-scrollbar-thumb': { background: TOOLTIP_SCROLL_THUMB_HOVER },
											} ),
										} }
									>
										{ visibleScans.map( ( scan ) => (
											<Box
												key={ scan.scannedAt }
												display="flex"
												justifyContent="space-between"
												gap={ 2.25 }
												flexShrink={ 0 }
												sx={ { fontVariantNumeric: 'tabular-nums' } }
											>
												<Typography variant="caption" color="text.tertiary" lineHeight="20px">
													{ formatTime( scan.scannedAt ) }
												</Typography>
												<Typography variant="caption" color="text.secondary" lineHeight="20px">
													{ Math.round( scan.score ) }
												</Typography>
											</Box>
										) ) }
									</Box>
									{ isExpanded && showFade && (
										<Box
											position="absolute"
											left={ 0 }
											right={ 0.75 }
											bottom={ 0 }
											height={ tooltipScansScrollFadeHeight }
											aria-hidden
											sx={ {
												background: 'linear-gradient(to bottom, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.96))',
												pointerEvents: 'none',
											} }
										/>
									) }
								</Box>
								{ hasManyScans && (
									<Box mt={ 0.75 } pt={ 0.75 } sx={ { borderTop: `1px solid ${ TOOLTIP_LIST_BORDER }` } }>
										<Button
											variant="text"
											color="inherit"
											size="small"
											aria-expanded={ isExpanded }
											onClick={ () => setShowAllScans( ( current ) => ! current ) }
											sx={ {
												p: '2px 0',
												minWidth: 0,
												fontSize: 12,
												fontWeight: 600,
												lineHeight: '16px',
												letterSpacing: '0.15px',
												color: 'text.primary',
												textDecoration: 'none',
												justifyContent: 'flex-start',
												'&:hover': { textDecoration: 'underline', background: 'transparent' },
											} }
										>
											{ isExpanded
												? __( 'Show less', 'elementor' )
												: sprintf(
													/* Translators: %d: Total number of scans on that day. */
													__( 'Show all %d scans', 'elementor' ),
													point.scans.length,
												) }
										</Button>
									</Box>
								) }
							</Box>
						) }
					</Box>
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
