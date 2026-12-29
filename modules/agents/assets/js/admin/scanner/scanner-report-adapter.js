import * as checkCopy from './scanner-check-copy';
import { classifyCheckFix } from './scanner-check-fixes';
import { getCommerceWhatItMeans } from './scanner-commerce-fixes';
import {
	CHECK_STATUS_FAIL,
	CHECK_STATUS_NEUTRAL,
	CHECK_STATUS_NOT_APPLICABLE,
	CHECK_STATUS_PASS,
	FAILING_CHECK_STATUSES,
	FIX_WITH_INFO,
	getPriorityFromTier,
	isNeutralCheck,
	normalizeCheckId,
	OUTSIDE_SCAN_STATUS_FAILED,
	OUTSIDE_SCAN_STATUS_OK,
	STAGE_COMMERCE,
} from './scanner-constants';
import {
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
import { normalizeReadinessScore } from './scanner-score';
import { toStageScoring } from './scanner-stages';

const toNumber = ( value ) => ( 'number' === typeof value ? value : 0 );

const toLowerKey = ( value ) => ( 'string' === typeof value ? value.toLowerCase() : '' );

const getCheckStatus = ( check ) => toLowerKey( check.status );

const isListedAsFix = ( check, { getStage, isUnmeasured } ) => FAILING_CHECK_STATUSES.includes( getCheckStatus( check ) ) ||
	( STAGE_COMMERCE === getStage( check ) && isNeutralCheck( check ) ) ||
	isUnmeasured( check );

const getMissingPoints = ( check ) => Math.max( 0, toNumber( check.possible ) - toNumber( check.earned ) );

const toFailingCheck = ( check, { getStage, getScoreShare } ) => {
	const classified = classifyCheckFix( check );

	return {
		id: check.id,
		title: checkCopy.getCheckTitle( check.id, check.label, false ),
		technicalName: check.label,
		points: getScoreShare( check, getMissingPoints( check ) ),
		tier: check.tier,
		priority: getPriorityFromTier( check.tier ),
		status: check.status,
		stage: getStage( check ),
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

const toUnmeasuredCheck = ( check, scoring ) => {
	const row = toFailingCheck( { ...check, status: CHECK_STATUS_FAIL }, scoring );

	return { ...row, fixPrompt: row.fixPrompt || row.explanation.howToFix };
};

const toIssue = ( check, scoring ) => ( scoring.isUnmeasured( check ) ? toUnmeasuredCheck( check, scoring ) : toFailingCheck( check, scoring ) );

const toPassingCheck = ( check, { getStage, getScoreShare } ) => ( {
	id: check.id,
	title: checkCopy.getCheckTitle( check.id, check.label, true ),
	technicalName: check.label,
	description: check.description ?? '',
	evidence: check.message ?? '',
	stage: getStage( check ),
	points: getScoreShare( check, toNumber( check.earned ) ),
} );

const isNotApplicableCommerceCheck = ( check, { getStage, isUnmeasured } ) => STAGE_COMMERCE === getStage( check ) &&
	CHECK_STATUS_NOT_APPLICABLE === getCheckStatus( check ) &&
	! isUnmeasured( check );

const toNotApplicableCommerceCheck = ( check ) => ( {
	id: check.id,
	title: check.label || check.id,
	technicalName: check.label,
	stage: STAGE_COMMERCE,
	points: 0,
	priority: null,
	status: CHECK_STATUS_NEUTRAL,
	evidence: check.message || getNotApplicableReason(),
	explanation: { whatItMeans: check.description || getCommerceWhatItMeans( check.id ), howToFix: '' },
	fixWith: FIX_WITH_INFO,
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
	};
};

const byPointsDescending = ( first, second ) => second.points - first.points;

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
	const reportChecks = report?.checks ?? [];
	const scoring = toStageScoring( report );
	const checks = scoring.activeChecks.filter( ( check ) => ! isNewStandardCheck( check ) );
	const newStandards = toNewStandardLists( reportChecks.filter( isNewStandardCheck ) );
	const issues = checks
		.filter( ( check ) => isListedAsFix( check, scoring ) )
		.map( ( check ) => toIssue( check, scoring ) );

	return {
		score: normalizeReadinessScore( report?.score ),
		ranAt: report?.scannedAt ?? null,
		retryAt: retryAt ?? report?.retryAt ?? null,
		stages: scoring.stages,
		checks: [
			...[ ...issues, ...newStandards.issues ].sort( byPointsDescending ),
			...newStandards.uncounted,
		],
		passingChecks: [
			...checks
				.filter( ( check ) => CHECK_STATUS_PASS === check.status )
				.map( ( check ) => toPassingCheck( check, scoring ) ),
			...newStandards.passing,
		],
		notApplicableChecks: [
			...checks.filter( ( check ) => isNotApplicableCommerceCheck( check, scoring ) ).map( toNotApplicableCommerceCheck ),
			...newStandards.notApplicable,
		],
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
