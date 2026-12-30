import { useEffect, useId, useRef, useState } from 'react';
import Alert from '@elementor/ui/Alert';
import Box from '@elementor/ui/Box';
import Button from '@elementor/ui/Button';
import Chip from '@elementor/ui/Chip';
import Divider from '@elementor/ui/Divider';
import MenuItem from '@elementor/ui/MenuItem';
import Select from '@elementor/ui/Select';
import Stack from '@elementor/ui/Stack';
import Typography from '@elementor/ui/Typography';
import { __, _n, sprintf } from '@wordpress/i18n';
import PropTypes from 'prop-types';

import { wpAdminInputResetSx } from '../../components/wp-admin-sx';
import {
	getStageLabels,
	isNeutralCheck,
	PRIORITY_RECOMMENDED,
	PRIORITY_REQUIRED,
	SCANNER_LAYOUT,
	sectionHeadingSx,
	STAGE_ACT,
	STAGE_COMMERCE,
	STAGE_IDENTIFY,
	STAGE_REACH,
} from '../scanner-constants';
import { getToggleModuleKey } from '../scanner-check-settings';
import { ChecksSummary } from './checks-summary';
import { FixTable, FixTableRows, TableCard } from './fix-table';

const TYPE_ALL = 'all';
const PRIORITY_ALL = 'all';
const FILTER_STAGES = [ STAGE_REACH, STAGE_IDENTIFY, STAGE_ACT ];
const SECTION_GAP = '20px';
const SHOW_ALL_FIXES_GAP = `${ SCANNER_LAYOUT.fixesShowAllGap }px`;
const VISIBLE_FIX_COUNT = 5;
// Keeps a scrolled-to alert clear of the fixed wp-admin top bars.
const ALERT_SCROLL_MARGIN = '96px';

const isUncountedNewStandard = ( check ) => Boolean( check.isNewStandard ) && isNeutralCheck( check );

const getFilterStages = ( checks ) => (
	checks.some( ( check ) => STAGE_COMMERCE === check.stage ) ? [ ...FILTER_STAGES, STAGE_COMMERCE ] : FILTER_STAGES
);

const getTypeOptions = ( stages ) => {
	const stageLabels = getStageLabels();

	return [
		{ id: TYPE_ALL, label: __( 'All', 'elementor' ) },
		...stages.map( ( stage ) => ( { id: stage, label: stageLabels[ stage ] } ) ),
	];
};

const isFixedByActivation = ( check, flow ) => {
	if ( ! check.resolvedByActivation ) {
		return false;
	}

	const moduleKey = getToggleModuleKey( check.id );

	if ( ! moduleKey ) {
		return true;
	}

	return ! flow.isModuleUnavailable?.( moduleKey ) && ! flow.moduleEnabled?.[ moduleKey ];
};

export const FixesFilters = ( { priority, stage, stages = FILTER_STAGES, onPriorityChange, onStageChange, isDisabled } ) => (
	<Stack direction="row" alignItems="center" gap={ 2 } flexWrap="wrap">
		<Stack direction="row" alignItems="center" gap={ 1 }>
			<Typography variant="body2" color={ isDisabled ? 'text.disabled' : 'text.primary' } sx={ { fontSize: '13px' } }>
				{ __( 'Priority', 'elementor' ) }
			</Typography>
			<Select
				size="tiny"
				value={ priority }
				disabled={ isDisabled }
				onChange={ ( event ) => onPriorityChange( event.target.value ) }
				inputProps={ { 'aria-label': __( 'Priority', 'elementor' ) } }
				sx={ { ...wpAdminInputResetSx, width: SCANNER_LAYOUT.prioritySelectWidth } }
			>
				<MenuItem value={ PRIORITY_ALL }>{ __( 'All', 'elementor' ) }</MenuItem>
				<MenuItem value={ PRIORITY_REQUIRED }>{ __( 'Required', 'elementor' ) }</MenuItem>
				<MenuItem value={ PRIORITY_RECOMMENDED }>{ __( 'Recommended', 'elementor' ) }</MenuItem>
			</Select>
		</Stack>
		<Divider orientation="vertical" flexItem />
		<Stack direction="row" alignItems="center" gap={ 1 } flexWrap="wrap">
			<Typography variant="body2" color={ isDisabled ? 'text.disabled' : 'text.primary' } sx={ { fontSize: '13px' } }>
				{ __( 'Layer', 'elementor' ) }
			</Typography>
			{ getTypeOptions( stages ).map( ( option ) => (
				<Chip
					key={ option.id }
					size="small"
					shape="rounded"
					color={ stage === option.id ? 'primary' : 'default' }
					label={ option.label }
					disabled={ isDisabled }
					onClick={ () => onStageChange( option.id ) }
					aria-pressed={ stage === option.id }
				/>
			) ) }
		</Stack>
	</Stack>
);

FixesFilters.propTypes = {
	priority: PropTypes.string.isRequired,
	stage: PropTypes.string.isRequired,
	stages: PropTypes.arrayOf( PropTypes.string ),
	onPriorityChange: PropTypes.func.isRequired,
	onStageChange: PropTypes.func.isRequired,
	isDisabled: PropTypes.bool,
};

// Stays mounted without a message, so it can tell a new message from one that was already there.
const PoppyAlert = ( { severity, message = '', shouldScroll = false } ) => {
	const alertRef = useRef( null );
	const previousMessageRef = useRef( message );

	useEffect( () => {
		if ( shouldScroll && message && message !== previousMessageRef.current ) {
			alertRef.current?.scrollIntoView?.( { block: 'nearest' } );
		}

		previousMessageRef.current = message;
	}, [ message, shouldScroll ] );

	if ( ! message ) {
		return null;
	}

	return <Alert ref={ alertRef } severity={ severity } sx={ { scrollMarginBlock: ALERT_SCROLL_MARGIN } }>{ message }</Alert>;
};

PoppyAlert.propTypes = {
	severity: PropTypes.oneOf( [ 'error', 'warning' ] ).isRequired,
	message: PropTypes.string,
	shouldScroll: PropTypes.bool,
};

const NotApplicableChecks = ( { checks, ...rowProps } ) => {
	const [ isOpen, setIsOpen ] = useState( false );
	const listId = useId();

	if ( ! checks.length ) {
		return null;
	}

	return (
		<Stack gap={ 1 }>
			<Box>
				<Button
					variant="text"
					color="secondary"
					size="small"
					aria-expanded={ isOpen }
					aria-controls={ listId }
					onClick={ () => setIsOpen( ( current ) => ! current ) }
				>
					{ sprintf(
						/* Translators: %d: Number of checks that don't apply to this site. */
						_n( '%d not applicable', '%d not applicable', checks.length, 'elementor' ),
						checks.length,
					) }
				</Button>
			</Box>
			<Box id={ listId }>
				{ isOpen && (
					<TableCard>
						<FixTableRows checks={ checks } { ...rowProps } />
					</TableCard>
				) }
			</Box>
		</Stack>
	);
};

NotApplicableChecks.propTypes = {
	checks: PropTypes.arrayOf( PropTypes.object ).isRequired,
};

export const FixesSection = ( { checks, notApplicableChecks = [], flow, agentAccessUrl, seoPluginSearchUrl, isActivated, isLoading } ) => {
	const [ requestedType, setSelectedType ] = useState( TYPE_ALL );
	const [ priority, setPriority ] = useState( PRIORITY_ALL );
	const [ isShowAllFixes, setIsShowAllFixes ] = useState( false );
	const filterStages = getFilterStages( checks );
	const selectedType = TYPE_ALL === requestedType || filterStages.includes( requestedType ) ? requestedType : TYPE_ALL;
	const isExpanded = flow.areChecksExpanded || isLoading;
	const filteredChecks = checks.filter( ( check ) => {
		const matchesPriority = PRIORITY_ALL === priority || check.priority === priority;
		const matchesType = TYPE_ALL === selectedType || check.stage === selectedType;

		return matchesPriority && matchesType;
	} );
	// Not applicable checks have no priority, so a specific priority leaves none of them.
	const filteredNotApplicableChecks = PRIORITY_ALL === priority
		? notApplicableChecks.filter( ( check ) => TYPE_ALL === selectedType || check.stage === selectedType )
		: [];
	const shownChecks = isShowAllFixes ? filteredChecks : filteredChecks.slice( 0, VISIBLE_FIX_COUNT );
	const hiddenChecks = filteredChecks.slice( VISIBLE_FIX_COUNT );
	const hiddenFixCount = hiddenChecks.filter( ( check ) => ! isUncountedNewStandard( check ) ).length;
	const showAllLabel = hiddenFixCount > 0
		? sprintf(
			/* Translators: %d: Number of fixes not shown in the list. */
			__( 'Show all fixes (+%d)', 'elementor' ),
			hiddenFixCount,
		)
		: __( 'Show all', 'elementor' );
	const isFixListVisible = isActivated || isExpanded;
	const activationFixes = checks.filter( ( check ) => isFixedByActivation( check, flow ) ).length;

	return (
		<Stack gap={ SECTION_GAP }>
			<Typography component="h3" color="text.primary" sx={ sectionHeadingSx }>{ __( 'Fix these next', 'elementor' ) }</Typography>
			<PoppyAlert severity="error" message={ flow.hasPoppyRow ? flow.poppyFixError : '' } shouldScroll={ flow.hasPoppyFixAction } />
			<PoppyAlert severity="warning" message={ flow.hasPoppyRow ? flow.poppyFixMessage : '' } shouldScroll={ flow.hasPoppyFixAction } />
			<FixesFilters
				priority={ priority }
				stage={ selectedType }
				stages={ filterStages }
				onPriorityChange={ setPriority }
				onStageChange={ setSelectedType }
			/>
			<Stack gap={ SHOW_ALL_FIXES_GAP }>
				{ ! isActivated && (
					<ChecksSummary
						checks={ checks }
						activationFixes={ activationFixes }
						isExpanded={ isExpanded }
						isLoading={ isLoading }
						onToggle={ flow.toggleChecksExpanded }
					>
						{ isExpanded && (
							<FixTableRows checks={ shownChecks } flow={ flow } agentAccessUrl={ agentAccessUrl } seoPluginSearchUrl={ seoPluginSearchUrl } isLoading={ isLoading } />
						) }
					</ChecksSummary>
				) }
				{ isActivated && (
					<FixTable checks={ shownChecks } flow={ flow } agentAccessUrl={ agentAccessUrl } seoPluginSearchUrl={ seoPluginSearchUrl } isLoading={ isLoading } />
				) }
				{ isFixListVisible && hiddenChecks.length > 0 && (
					<Stack direction="row" justifyContent="flex-end">
						<Button variant="text" color="info" size="medium" onClick={ () => setIsShowAllFixes( ( current ) => ! current ) }>
							{ isShowAllFixes ? __( 'Show less', 'elementor' ) : showAllLabel }
						</Button>
					</Stack>
				) }
			</Stack>
			<NotApplicableChecks
				checks={ filteredNotApplicableChecks }
				flow={ flow }
				agentAccessUrl={ agentAccessUrl }
				seoPluginSearchUrl={ seoPluginSearchUrl }
				isLoading={ isLoading }
			/>
		</Stack>
	);
};

FixesSection.propTypes = {
	checks: PropTypes.arrayOf( PropTypes.object ).isRequired,
	notApplicableChecks: PropTypes.arrayOf( PropTypes.object ),
	flow: PropTypes.object.isRequired,
	agentAccessUrl: PropTypes.string.isRequired,
	seoPluginSearchUrl: PropTypes.string.isRequired,
	isActivated: PropTypes.bool,
	isLoading: PropTypes.bool,
};
