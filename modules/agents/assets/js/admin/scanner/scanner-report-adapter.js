import * as checkCopy from './scanner-check-copy';
import { classifyCheckFix } from './scanner-check-fixes';
import { getCommerceWhatItMeans } from './scanner-commerce-fixes';
import {
	CHECK_STATUS_NOT_APPLICABLE,
	CHECK_STATUS_PASS,
	FAILING_CHECK_STATUSES,
	getPriorityFromTier,
	isNeutralCheck,
	normalizeCheckId,
	OUTSIDE_SCAN_STATUS_FAILED,
	OUTSIDE_SCAN_STATUS_OK,
	RESULTLESS_CHECK_STATUSES,
	STAGE_ACT,
	STAGE_COMMERCE,
	STAGE_IDENTIFY,
	STAGE_REACH,
} from './scanner-constants';
import {
	getExplainPrompt,
	getNewStandardCopyOverride,
	getNewStandardDotStatus,
	getNewStandardStage,
	getNewStandardState,
	getNotApplicableReason,
	isNewStandardCheck,
	NEW_STANDARD_STATE_NOT_APPLICABLE,
	NEW_STANDARD_STATE_PARTIAL,
	NEW_STANDARD_STATE_PASS,
	STATES_WITHOUT_ACTIONS,
} from './scanner-new-standards';
import { normalizeReadinessScore, READINESS_SCORE_MAX } from './scanner-score';

const LAYER_STAGES = {
	discovery: STAGE_REACH,
	accessibility: STAGE_IDENTIFY,
	usability: STAGE_ACT,
	payments: STAGE_COMMERCE,
};

const toNumber = ( value ) => ( 'number' === typeof value ? value : 0 );

const TASK_STAGES = {
	find: STAGE_REACH,
	read: STAGE_IDENTIFY,
	act: STAGE_ACT,
	commerce: STAGE_COMMERCE,
};

const toLowerKey = ( value ) => ( 'string' === typeof value ? value.toLowerCase() : '' );

const getCheckStage = ( check ) => TASK_STAGES[ toLowerKey( check.task ) ] ?? LAYER_STAGES[ toLowerKey( check.layer ) ];

const getCheckStatus = ( check ) => toLowerKey( check.status );

const getCountedChecks = ( checks, stageId ) => {
	const stageChecks = checks.filter( ( check ) => getCheckStage( check ) === stageId );

	return STAGE_COMMERCE === stageId
		? stageChecks.filter( ( check ) => ! RESULTLESS_CHECK_STATUSES.includes( getCheckStatus( check ) ) )
		: stageChecks.filter( ( check ) => CHECK_STATUS_NOT_APPLICABLE !== check.status && check.scorable );
};

const toStages = ( checks ) => Object.values( LAYER_STAGES ).map( ( stageId ) => {
	const countedChecks = getCountedChecks( checks, stageId );

	return {
		id: stageId,
		earned: countedChecks.filter( ( check ) => CHECK_STATUS_PASS === getCheckStatus( check ) ).length,
		total: countedChecks.length,
		...( STAGE_COMMERCE === stageId && 0 === countedChecks.length ? { isComingSoon: true } : {} ),
	};
} );

const getActiveWeight = ( layers ) => Object.values( layers )
	.filter( ( layer ) => toNumber( layer?.possible ) > 0 )
	.reduce( ( total, layer ) => total + toNumber( layer.weight ), 0 );

// The score is a weighted average of layer percentages, so a check's points are its share of its layer scaled by that layer's weight.
const getScoreShare = ( checkPoints, layer, activeWeight ) => {
	const layerPossible = toNumber( layer?.possible );

	if ( ! checkPoints || ! layerPossible || ! activeWeight ) {
		return 0;
	}

	return Math.round( ( checkPoints / layerPossible ) * ( toNumber( layer.weight ) / activeWeight ) * READINESS_SCORE_MAX );
};

const isNeutralCommerceCheck = ( check ) => STAGE_COMMERCE === getCheckStage( check ) && isNeutralCheck( check );

const isListedAsFix = ( check ) => FAILING_CHECK_STATUSES.includes( getCheckStatus( check ) ) || isNeutralCommerceCheck( check );

const getMissingPoints = ( check ) => ( check.scorable ? Math.max( 0, toNumber( check.possible ) - toNumber( check.earned ) ) : 0 );

const toFailingCheck = ( check, layers, activeWeight ) => {
	const classified = classifyCheckFix( check );

	return {
		id: check.id,
		title: checkCopy.getCheckTitle( check.id, check.label, false ),
		technicalName: check.label,
		points: getScoreShare( getMissingPoints( check ), layers[ check.layer ], activeWeight ),
		tier: check.tier,
		priority: getPriorityFromTier( check.tier ),
		status: check.status,
		stage: getCheckStage( check ),
		evidence: check.message ?? '',
		explanation: {
			whatItMeans: check.description || getCommerceWhatItMeans( check.id ),
			howToFix: classified.howToFix,
		},
		fixPrompt: classified.fixPrompt,
		fixWith: classified.fixWith,
		resolvedByActivation: classified.resolvedByActivation,
	};
};

const toPassingCheck = ( check, layers, activeWeight ) => ( {
	id: check.id,
	title: checkCopy.getCheckTitle( check.id, check.label, true ),
	technicalName: check.label,
	description: check.description ?? '',
	evidence: check.message ?? '',
	stage: getCheckStage( check ),
	points: getScoreShare( toNumber( check.earned ), layers[ check.layer ], activeWeight ),
} );

const toNewStandardCheck = ( check ) => {
	const state = getNewStandardState( check );
	const id = normalizeCheckId( check.id );
	const copyOverride = getNewStandardCopyOverride( id );
	const title = copyOverride?.title ?? ( check.label || id );
	const evidence = check.message || ( NEW_STANDARD_STATE_NOT_APPLICABLE === state ? getNotApplicableReason() : '' );
	const whatItMeans = copyOverride?.whatItMeans ?? check.description ?? '';
	const howToFix = STATES_WITHOUT_ACTIONS.includes( state ) ? '' : ( copyOverride?.howToFix ?? classifyCheckFix( check ).howToFix );

	return {
		id,
		title,
		technicalName: check.label,
		isNewStandard: true,
		stage: getNewStandardStage( id ),
		points: 0,
		priority: null,
		status: getNewStandardDotStatus( state ),
		state,
		description: whatItMeans,
		evidence,
		explanation: { whatItMeans, howToFix },
		fixPrompt: getExplainPrompt( { title, evidence, whatItMeans } ),
	};
};

const byPointsDescending = ( first, second ) => second.points - first.points;

// Poppy rows are unscored: they join the lists but never the stages.
const toNewStandardLists = ( checks ) => {
	const rows = checks.map( toNewStandardCheck );
	const isIssue = ( row ) => NEW_STANDARD_STATE_PARTIAL === row.state;
	const isApplicable = ( row ) => NEW_STANDARD_STATE_NOT_APPLICABLE !== row.state;
	const isPassing = ( row ) => NEW_STANDARD_STATE_PASS === row.state;

	return {
		issues: rows.filter( isIssue ),
		uncounted: rows.filter( ( row ) => isApplicable( row ) && ! isIssue( row ) && ! isPassing( row ) ),
		passing: rows.filter( isPassing ),
		notApplicable: rows.filter( ( row ) => ! isApplicable( row ) ),
	};
};

const toRetryTimestamp = ( retryAt ) => {
	const timestamp = retryAt ? Date.parse( retryAt ) : Number.NaN;

	return Number.isNaN( timestamp ) ? null : timestamp;
};

export const getLaterRetryAt = ( currentRetryAt, nextRetryAt ) => {
	const nextTimestamp = toRetryTimestamp( nextRetryAt );

	if ( null === nextTimestamp ) {
		return currentRetryAt ?? null;
	}

	const currentTimestamp = toRetryTimestamp( currentRetryAt );

	if ( null === currentTimestamp || nextTimestamp >= currentTimestamp ) {
		return nextRetryAt;
	}

	return currentRetryAt;
};

const isHistoryPoint = ( point ) => 'string' === typeof point?.date &&
	! Number.isNaN( Date.parse( point.date ) ) &&
	Number.isFinite( point?.score );

const toHistory = ( scoringHistory ) => ( Array.isArray( scoringHistory ) ? scoringHistory : [] )
	.filter( isHistoryPoint )
	.map( ( { date, score } ) => ( { scannedAt: date, score } ) )
	.sort( ( a, b ) => Date.parse( a.scannedAt ) - Date.parse( b.scannedAt ) );

export const toScanResult = ( report, retryAt = null ) => {
	const layers = report?.layers ?? {};
	const reportChecks = report?.checks ?? [];
	const checks = reportChecks.filter( ( check ) => ! isNewStandardCheck( check ) );
	const activeWeight = getActiveWeight( layers );
	const newStandards = toNewStandardLists( reportChecks.filter( isNewStandardCheck ) );
	const issues = checks
		.filter( isListedAsFix )
		.map( ( check ) => toFailingCheck( check, layers, activeWeight ) );

	return {
		score: normalizeReadinessScore( report?.score ),
		ranAt: report?.scannedAt ?? null,
		retryAt: retryAt ?? report?.retryAt ?? null,
		stages: toStages( checks ),
		checks: [
			...[ ...issues, ...newStandards.issues ].sort( byPointsDescending ),
			...newStandards.uncounted,
		],
		passingChecks: [
			...checks
				.filter( ( check ) => CHECK_STATUS_PASS === check.status )
				.map( ( check ) => toPassingCheck( check, layers, activeWeight ) ),
			...newStandards.passing,
		],
		notApplicableChecks: newStandards.notApplicable,
		history: toHistory( report?.scoringHistory ),
		outsideScan: { status: OUTSIDE_SCAN_STATUS_OK, reason: null },
		activation: { scoreAfter: null },
	};
};

export const toFailedScanResult = ( reason = null ) => ( {
	score: null,
	ranAt: null,
	retryAt: null,
	stages: [],
	checks: [],
	passingChecks: [],
	notApplicableChecks: [],
	history: [],
	outsideScan: { status: OUTSIDE_SCAN_STATUS_FAILED, reason },
	activation: { scoreAfter: null },
} );
