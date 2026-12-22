import { useMemo, useState } from 'react';
import Box from '@elementor/ui/Box';
import Button from '@elementor/ui/Button';
import Chip from '@elementor/ui/Chip';
import Stack from '@elementor/ui/Stack';
import Typography from '@elementor/ui/Typography';
import { __ } from '@wordpress/i18n';
import PropTypes from 'prop-types';

import {
	TARGET_LOCATION_SCORE_HISTORY,
	TARGET_NAME_RESCAN,
} from '../../analytics/agent-ready-events';
import {
	SCANNER_COLORS,
	SCANNER_LAYOUT,
	SCORE_HISTORY_CHART,
	SCORE_HISTORY_RANGE_1M,
	SCORE_HISTORY_RANGE_3M,
	SCORE_HISTORY_RANGE_ALL,
	SCORE_HISTORY_RANGE_MONTHS,
	SCORE_HISTORY_RANGES,
} from '../scanner-constants';
import { AgentReadyStarIcon } from './agent-ready-star-icon';
import { groupScansByDay, ScoreHistoryChart } from './score-history-chart';
import { scannerButtonSx } from './scanner-button-sx';

const RANGE_LABELS = {
	[ SCORE_HISTORY_RANGE_1M ]: __( '1M', 'elementor' ),
	[ SCORE_HISTORY_RANGE_3M ]: __( '3M', 'elementor' ),
	[ SCORE_HISTORY_RANGE_ALL ]: __( 'All', 'elementor' ),
};

const LEGEND_LINE_WIDTH = 21;

const getRangeStart = ( range, now ) => {
	const months = SCORE_HISTORY_RANGE_MONTHS[ range ];

	if ( ! months ) {
		return null;
	}

	const start = new Date( now );
	start.setUTCMonth( start.getUTCMonth() - months );

	return start.getTime();
};

export const filterHistoryByRange = ( history, range, now = Date.now() ) => {
	const start = getRangeStart( range, now );

	if ( null === start ) {
		return history;
	}

	const sorted = [ ...history ].sort(
		( left, right ) => Date.parse( left.scannedAt ) - Date.parse( right.scannedAt ),
	);
	const isInRange = ( point ) => Date.parse( point.scannedAt ) >= start;
	const lastBeforeRange = sorted.filter( ( point ) => ! isInRange( point ) ).pop();

	return [ ...( lastBeforeRange ? [ lastBeforeRange ] : [] ), ...sorted.filter( isInRange ) ];
};

const ScoreHistoryEmptyState = ( { onRescan, isRescanDisabled } ) => (
	<Stack alignItems="center" justifyContent="center" spacing={ 2 } py={ 6 } px={ 3 } textAlign="center">
		<AgentReadyStarIcon sx={ { color: SCANNER_COLORS.accent, fontSize: 40, width: 40, height: 40 } } />
		<Stack spacing={ 0.5 } maxWidth={ 420 }>
			<Typography variant="h6" component="h3" color="text.primary">
				{ __( 'Your starting point is set', 'elementor' ) }
			</Typography>
			<Typography variant="body2" color="text.secondary">
				{ __( 'Made changes to your site? Rescan to see how your readiness score has changed.', 'elementor' ) }
			</Typography>
		</Stack>
		{ onRescan && (
			<Button
				variant="contained"
				color="secondary"
				onClick={ () => onRescan( { targetName: TARGET_NAME_RESCAN, targetLocation: TARGET_LOCATION_SCORE_HISTORY } ) }
				disabled={ isRescanDisabled }
				sx={ scannerButtonSx.accent }
			>
				{ __( 'Rescan site', 'elementor' ) }
			</Button>
		) }
	</Stack>
);

ScoreHistoryEmptyState.propTypes = {
	onRescan: PropTypes.func,
	isRescanDisabled: PropTypes.bool,
};

const ScoreHistoryRangeControl = ( { range, onRangeChange } ) => (
	<Stack direction="row" gap={ 1 } role="group" aria-label={ __( 'Time range', 'elementor' ) }>
		{ SCORE_HISTORY_RANGES.map( ( value ) => {
			const isSelected = value === range;

			return (
				<Chip
					key={ value }
					label={ RANGE_LABELS[ value ] }
					size="small"
					shape="rounded"
					color={ isSelected ? 'primary' : 'secondary' }
					variant={ isSelected ? 'filled' : 'standard' }
					aria-pressed={ isSelected }
					onClick={ () => onRangeChange( value ) }
				/>
			);
		} ) }
	</Stack>
);

ScoreHistoryRangeControl.propTypes = {
	range: PropTypes.oneOf( SCORE_HISTORY_RANGES ).isRequired,
	onRangeChange: PropTypes.func.isRequired,
};

const ScoreHistoryLegend = () => (
	<Stack direction="row" justifyContent="center" alignItems="center" gap={ 3 }>
		<Stack direction="row" alignItems="center" gap={ 1 }>
			<Box width={ LEGEND_LINE_WIDTH } height={ `${ SCORE_HISTORY_CHART.lineWidth }px` } bgcolor={ SCANNER_COLORS.scoreHistoryLine } />
			<Typography variant="body2" color="text.secondary">{ __( 'Score', 'elementor' ) }</Typography>
		</Stack>
	</Stack>
);

export const ScoreHistoryCard = ( { enabled, history = [], onRescan, isRescanDisabled = false } ) => {
	const [ range, setRange ] = useState( SCORE_HISTORY_RANGE_1M );
	const points = useMemo( () => filterHistoryByRange( history, range ), [ history, range ] );
	const showEmpty = groupScansByDay( points ).length < SCORE_HISTORY_CHART.minPointsForLine;

	if ( ! enabled ) {
		return null;
	}

	return (
		<Box
			bgcolor={ SCANNER_COLORS.paper }
			border={ 1 }
			borderColor="divider"
			borderRadius={ SCANNER_LAYOUT.cardRadius }
			px={ 2.5 }
			py={ 2 }
			data-testid="score-history-card"
		>
			<Stack spacing={ 1 }>
				<Stack pb={ 1 }>
					<Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" rowGap={ 1 }>
						<Typography variant="subtitle1" component="h3" color="text.primary">
							{ __( 'Progress', 'elementor' ) }
						</Typography>
						<ScoreHistoryRangeControl range={ range } onRangeChange={ setRange } />
					</Stack>
					<Typography variant="body2" color="text.secondary">
						{ __( 'Your readiness score over time.', 'elementor' ) }
					</Typography>
				</Stack>
				{ showEmpty ? (
					<ScoreHistoryEmptyState onRescan={ onRescan } isRescanDisabled={ isRescanDisabled } />
				) : (
					<>
						<ScoreHistoryChart points={ points } />
						<ScoreHistoryLegend />
					</>
				) }
			</Stack>
		</Box>
	);
};

ScoreHistoryCard.propTypes = {
	enabled: PropTypes.bool,
	history: PropTypes.arrayOf( PropTypes.shape( {
		scannedAt: PropTypes.string.isRequired,
		score: PropTypes.number.isRequired,
	} ) ),
	onRescan: PropTypes.func,
	isRescanDisabled: PropTypes.bool,
};
