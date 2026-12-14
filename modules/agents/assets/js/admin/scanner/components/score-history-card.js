import { useMemo, useRef, useState } from 'react';
import Box from '@elementor/ui/Box';
import Button from '@elementor/ui/Button';
import CircularProgress from '@elementor/ui/CircularProgress';
import DatePicker from '@elementor/ui/DatePicker';
import Popover from '@elementor/ui/Popover';
import Stack from '@elementor/ui/Stack';
import ToggleButton from '@elementor/ui/ToggleButton';
import ToggleButtonGroup from '@elementor/ui/ToggleButtonGroup';
import Typography from '@elementor/ui/Typography';
import { __ } from '@wordpress/i18n';
import PropTypes from 'prop-types';

import {
	SCANNER_COLORS,
	SCANNER_LAYOUT,
	SCORE_HISTORY_CHART,
	SCORE_HISTORY_RANGE_30D,
	SCORE_HISTORY_RANGE_7D,
	SCORE_HISTORY_RANGE_90D,
	SCORE_HISTORY_RANGE_CUSTOM,
	SCORE_HISTORY_RANGES,
	sectionHeadingSx,
} from '../scanner-constants';
import { useScoreHistory } from '../use-score-history';
import { AgentReadyStarIcon } from './agent-ready-star-icon';
import { ScoreHistoryChart } from './score-history-chart';
import { scannerButtonSx } from './scanner-button-sx';

const RANGE_LABELS = {
	[ SCORE_HISTORY_RANGE_7D ]: '7d',
	[ SCORE_HISTORY_RANGE_30D ]: '30d',
	[ SCORE_HISTORY_RANGE_90D ]: '90d',
	[ SCORE_HISTORY_RANGE_CUSTOM ]: __( 'Custom', 'elementor' ),
};

const toDateInputValue = ( date ) => {
	if ( ! ( date instanceof Date ) || Number.isNaN( date.getTime() ) ) {
		return '';
	}

	const year = date.getFullYear();
	const month = String( date.getMonth() + 1 ).padStart( 2, '0' );
	const day = String( date.getDate() ).padStart( 2, '0' );

	return `${ year }-${ month }-${ day }`;
};

const parseDateInputValue = ( value ) => {
	if ( ! value ) {
		return null;
	}

	const [ year, month, day ] = value.split( '-' ).map( Number );

	if ( ! year || ! month || ! day ) {
		return null;
	}

	return new Date( year, month - 1, day );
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
				onClick={ onRescan }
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

const ScoreHistoryRangeControl = ( {
	range,
	onRangeChange,
	customFrom,
	customTo,
	onCustomApply,
} ) => {
	const customAnchorRef = useRef( null );
	const [ isCustomOpen, setIsCustomOpen ] = useState( false );
	const [ draftFrom, setDraftFrom ] = useState( customFrom );
	const [ draftTo, setDraftTo ] = useState( customTo );

	const handleRangeChange = ( _event, nextRange ) => {
		if ( null === nextRange ) {
			return;
		}

		if ( SCORE_HISTORY_RANGE_CUSTOM === nextRange ) {
			setDraftFrom( customFrom );
			setDraftTo( customTo );
			setIsCustomOpen( true );
			onRangeChange( nextRange );
			return;
		}

		setIsCustomOpen( false );
		onRangeChange( nextRange );
	};

	const handleApplyCustom = () => {
		if ( ! draftFrom || ! draftTo || draftFrom > draftTo ) {
			return;
		}

		onCustomApply( draftFrom, draftTo );
		setIsCustomOpen( false );
	};

	return (
		<>
			<Box ref={ customAnchorRef } component="span" display="inline-flex">
				<ToggleButtonGroup
					exclusive
					size="small"
					value={ range }
					onChange={ handleRangeChange }
					aria-label={ __( 'Time range', 'elementor' ) }
					sx={ {
						gap: 1,
						'& .MuiToggleButtonGroup-grouped': {
							border: 0,
							borderRadius: '6px !important',
							px: 1,
							py: 0.375,
							textTransform: 'none',
							bgcolor: SCANNER_COLORS.secondaryChipBackground,
							color: SCANNER_COLORS.secondaryChipText,
							'&.Mui-selected': {
								bgcolor: SCANNER_COLORS.scoreHistoryChipOn,
								color: '#fff',
								'&:hover': {
									bgcolor: SCANNER_COLORS.scoreHistoryChipOn,
								},
							},
						},
					} }
				>
					{ SCORE_HISTORY_RANGES.map( ( value ) => (
						<ToggleButton key={ value } value={ value }>
							{ RANGE_LABELS[ value ] }
						</ToggleButton>
					) ) }
				</ToggleButtonGroup>
			</Box>
			<Popover
				open={ isCustomOpen }
				anchorEl={ customAnchorRef.current }
				onClose={ () => setIsCustomOpen( false ) }
				anchorOrigin={ { vertical: 'bottom', horizontal: 'right' } }
				transformOrigin={ { vertical: 'top', horizontal: 'right' } }
				slotProps={ { paper: { sx: { p: 2, mt: 1, minWidth: 280 } } } }
			>
				<Stack spacing={ 2 }>
					<Typography variant="subtitle2">{ __( 'Custom range', 'elementor' ) }</Typography>
					<DatePicker
						label={ __( 'From', 'elementor' ) }
						value={ parseDateInputValue( draftFrom ) }
						onChange={ ( value ) => setDraftFrom( toDateInputValue( value ) ) }
						slotProps={ { textField: { size: 'small', fullWidth: true } } }
					/>
					<DatePicker
						label={ __( 'To', 'elementor' ) }
						value={ parseDateInputValue( draftTo ) }
						onChange={ ( value ) => setDraftTo( toDateInputValue( value ) ) }
						slotProps={ { textField: { size: 'small', fullWidth: true } } }
					/>
					<Button
						variant="contained"
						color="secondary"
						onClick={ handleApplyCustom }
						disabled={ ! draftFrom || ! draftTo || draftFrom > draftTo }
						sx={ scannerButtonSx.accent }
					>
						{ __( 'Apply', 'elementor' ) }
					</Button>
				</Stack>
			</Popover>
		</>
	);
};

ScoreHistoryRangeControl.propTypes = {
	range: PropTypes.oneOf( SCORE_HISTORY_RANGES ).isRequired,
	onRangeChange: PropTypes.func.isRequired,
	customFrom: PropTypes.string,
	customTo: PropTypes.string,
	onCustomApply: PropTypes.func.isRequired,
};

export const ScoreHistoryCard = ( { enabled, onRescan, isRescanDisabled = false } ) => {
	const [ range, setRange ] = useState( SCORE_HISTORY_RANGE_7D );
	const [ customFrom, setCustomFrom ] = useState( '' );
	const [ customTo, setCustomTo ] = useState( '' );
	const { data, isLoading, isError, isReady } = useScoreHistory( {
		enabled,
		range,
		customFrom: SCORE_HISTORY_RANGE_CUSTOM === range ? customFrom : null,
		customTo: SCORE_HISTORY_RANGE_CUSTOM === range ? customTo : null,
	} );

	const points = data?.points ?? [];
	const average = data?.average ?? null;
	const showEmpty = isReady && points.length < SCORE_HISTORY_CHART.minPointsForLine;
	const chartWidth = useMemo( () => 720, [] );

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
				<Stack direction="row" alignItems="center" justifyContent="space-between" gap={ 1.5 } flexWrap="wrap">
					<Typography component="h3" sx={ sectionHeadingSx } color="text.primary">
						{ __( 'Progress', 'elementor' ) }
					</Typography>
					<ScoreHistoryRangeControl
						range={ range }
						onRangeChange={ setRange }
						customFrom={ customFrom }
						customTo={ customTo }
						onCustomApply={ ( from, to ) => {
							setCustomFrom( from );
							setCustomTo( to );
							setRange( SCORE_HISTORY_RANGE_CUSTOM );
						} }
					/>
				</Stack>
				<Typography variant="body2" color="text.secondary">
					{ __( 'Your readiness score over time, compared with the average site.', 'elementor' ) }
				</Typography>
				{ isLoading && (
					<Stack alignItems="center" justifyContent="center" minHeight={ SCORE_HISTORY_CHART.height }>
						<CircularProgress size={ 28 } />
					</Stack>
				) }
				{ isError && (
					<Stack alignItems="center" justifyContent="center" minHeight={ SCORE_HISTORY_CHART.height } px={ 3 }>
						<Typography variant="body2" color="error.main" textAlign="center">
							{ __( 'We couldn\'t load your score history. Try again in a moment.', 'elementor' ) }
						</Typography>
					</Stack>
				) }
				{ showEmpty && (
					<ScoreHistoryEmptyState onRescan={ onRescan } isRescanDisabled={ isRescanDisabled } />
				) }
				{ isReady && ! showEmpty && (
					<>
						<ScoreHistoryChart points={ points } average={ average } width={ chartWidth } />
						<Stack direction="row" justifyContent="center" alignItems="center" gap={ 3 } height={ 20 }>
							<Stack direction="row" alignItems="center" gap={ 1 }>
								<Box width={ 21 } height={ 2 } bgcolor={ SCANNER_COLORS.scoreHistoryLine } />
								<Typography variant="body2" color="text.secondary">{ __( 'Score', 'elementor' ) }</Typography>
							</Stack>
							{ null !== average && (
								<Stack direction="row" alignItems="center" gap={ 1 }>
									<Box
										width={ 21 }
										height={ 1 }
										sx={ {
											backgroundImage: `repeating-linear-gradient(to right, ${ SCANNER_COLORS.scoreHistoryAverage } 0 2px, transparent 2px 4px)`,
										} }
									/>
									<Typography variant="body2" color="text.secondary">{ __( 'Average', 'elementor' ) }</Typography>
								</Stack>
							) }
						</Stack>
					</>
				) }
			</Stack>
		</Box>
	);
};

ScoreHistoryCard.propTypes = {
	enabled: PropTypes.bool,
	onRescan: PropTypes.func,
	isRescanDisabled: PropTypes.bool,
};
