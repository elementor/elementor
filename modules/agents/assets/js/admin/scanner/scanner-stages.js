import {
	CHECK_STATUS_FAIL,
	CHECK_STATUS_NOT_APPLICABLE,
	CHECK_STATUS_PARTIAL,
	CHECK_STATUS_PASS,
	RESULTLESS_CHECK_STATUSES,
	STAGE_ACT,
	STAGE_COMMERCE,
	STAGE_IDENTIFY,
	STAGE_REACH,
} from './scanner-constants';
import { READINESS_SCORE_MAX } from './scanner-score';

const COMMERCE_LAYER = 'payments';
const COMMERCE_TASK = 'commerce';
const COMMERCE_STATUS_SHARES = {
	[ CHECK_STATUS_PASS ]: 1,
	[ CHECK_STATUS_PARTIAL ]: 0.5,
	[ CHECK_STATUS_FAIL ]: 0,
};

const TASK_STAGES = {
	find: STAGE_REACH,
	read: STAGE_IDENTIFY,
	act: STAGE_ACT,
};

const LAYER_STAGES = {
	discovery: STAGE_REACH,
	accessibility: STAGE_IDENTIFY,
	usability: STAGE_ACT,
};

const READINESS_KEYS = {
	[ STAGE_REACH ]: 'find',
	[ STAGE_IDENTIFY ]: 'read',
	[ STAGE_ACT ]: 'act',
};

const toNumber = ( value ) => Number( value ) || 0;

const toLowerKey = ( value ) => ( 'string' === typeof value ? value.toLowerCase() : '' );

const isCommerceLayer = ( check ) => COMMERCE_LAYER === toLowerKey( check.layer );

const isCommerceTask = ( check ) => COMMERCE_TASK === toLowerKey( check.task );

const getCheckStage = ( check, isCommerceShown ) => {
	if ( isCommerceLayer( check ) || ( isCommerceShown && isCommerceTask( check ) ) ) {
		return STAGE_COMMERCE;
	}

	return TASK_STAGES[ toLowerKey( check.task ) ] ?? LAYER_STAGES[ toLowerKey( check.layer ) ] ?? STAGE_REACH;
};

const getActiveTestType = ( report ) => report?.testTypes?.find( ( { id } ) => id === report.testType );

const getActiveChecks = ( report, activeType ) => {
	const checks = report?.checks ?? [];

	if ( ! activeType?.checkIds ) {
		return checks;
	}

	const activeIds = new Set( activeType.checkIds );

	return checks.filter( ( check ) => activeIds.has( check.id ) );
};

const isScored = ( check ) => Boolean( check.scorable ) && toNumber( check.possible ) > 0;

const toScoredTally = ( checks ) => checks.filter( isScored ).reduce(
	( tally, check ) => ( {
		earned: tally.earned + toNumber( check.earned ),
		possible: tally.possible + toNumber( check.possible ),
	} ),
	{ earned: 0, possible: 0 },
);

const hasResult = ( check ) => ! RESULTLESS_CHECK_STATUSES.includes( toLowerKey( check.status ) );

const isDetectedStore = ( report ) => true === report?.isCommerce && Boolean( report?.commerce );

const isUnmeasuredStore = ( report, checks ) => isDetectedStore( report ) && ! checks.filter( isCommerceLayer ).some( hasResult );

const isNotApplicablePayment = ( check ) => isCommerceLayer( check ) && CHECK_STATUS_NOT_APPLICABLE === toLowerKey( check.status );

const getCommerceEarned = ( check, share, maxScore ) => {
	const earned = toNumber( check.earned );

	return earned > 0 ? Math.min( maxScore, earned ) : share * maxScore;
};

const toCommerceTally = ( checks, isUnmeasured ) => checks.reduce( ( tally, check ) => {
	const maxScore = toNumber( check.maxScore );

	if ( maxScore <= 0 ) {
		return tally;
	}

	if ( isUnmeasured( check ) ) {
		return { ...tally, possible: tally.possible + maxScore };
	}

	const status = toLowerKey( check.status );
	const share = COMMERCE_STATUS_SHARES[ status ];

	if ( undefined === share ) {
		return tally;
	}

	return {
		earned: tally.earned + getCommerceEarned( check, share, maxScore ),
		possible: tally.possible + maxScore,
	};
}, { earned: 0, possible: 0 } );

const toRoundedStage = ( id, { earned, possible } ) => ( {
	id,
	earned: Math.round( earned ),
	possible: Math.round( possible ),
} );

const createScoreShare = ( readiness, activeChecks, tallies, getStage ) => {
	const activeIds = new Set( activeChecks.map( ( check ) => check.id ) );

	return ( check, checkPoints ) => {
		const stageId = getStage( check );
		const stagePossible = tallies[ stageId ]?.possible;

		if ( ! activeIds.has( check.id ) || ! isScored( check ) || ! stagePossible ) {
			return 0;
		}

		const weight = toNumber( readiness?.[ READINESS_KEYS[ stageId ] ]?.weight );

		return Math.round( ( READINESS_SCORE_MAX * weight * checkPoints ) / stagePossible );
	};
};

export const toStageScoring = ( report ) => {
	const activeType = getActiveTestType( report );
	const activeChecks = getActiveChecks( report, activeType );
	const isStore = isDetectedStore( report );
	const isCommerceShown = isStore || activeChecks.filter( isCommerceLayer ).some( hasResult );
	const getStage = ( check ) => getCheckStage( check, isCommerceShown );
	const isStoreUnmeasured = isUnmeasuredStore( report, activeChecks );
	const isUnmeasured = ( check ) => isStoreUnmeasured && isNotApplicablePayment( check );
	const getStageChecks = ( stageId ) => activeChecks.filter( ( check ) => getStage( check ) === stageId );
	const tallies = Object.fromEntries( Object.keys( READINESS_KEYS ).map( ( stageId ) => [ stageId, toScoredTally( getStageChecks( stageId ) ) ] ) );
	const stages = Object.entries( tallies ).map( ( [ stageId, tally ] ) => toRoundedStage( stageId, tally ) );

	if ( isCommerceShown ) {
		stages.push( toRoundedStage( STAGE_COMMERCE, toCommerceTally( getStageChecks( STAGE_COMMERCE ), isUnmeasured ) ) );
	}

	return {
		stages,
		activeChecks,
		getStage,
		isUnmeasured,
		getScoreShare: createScoreShare( activeType?.readiness, activeChecks, tallies, getStage ),
	};
};
