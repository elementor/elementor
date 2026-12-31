import {
	SCORE_TIER_HIGH,
	SCORE_TIER_LOW,
	SCORE_TIER_MID,
	STAGE_GETTING_THERE_MIN_PERCENT,
	STAGE_STRONG_MIN_PERCENT,
} from './scanner-constants';

export const READINESS_SCORE_MAX = 100;

const getScoreTierThresholds = () => window.elementorAgentsReadyConfig.scanner.scoreTiers;

export const getScoreTier = ( score ) => {
	const { lowMax, highMin } = getScoreTierThresholds();

	if ( score <= lowMax ) {
		return SCORE_TIER_LOW;
	}

	if ( score < highMin ) {
		return SCORE_TIER_MID;
	}

	return SCORE_TIER_HIGH;
};

export const getStagePassPercent = ( stage ) => {
	if ( stage.possible <= 0 ) {
		return null;
	}

	return normalizeReadinessScore( ( READINESS_SCORE_MAX * stage.earned ) / stage.possible );
};

export const getStageHealthTier = ( stage ) => {
	const passPercent = getStagePassPercent( stage );

	if ( null === passPercent ) {
		return null;
	}

	if ( passPercent >= STAGE_STRONG_MIN_PERCENT ) {
		return SCORE_TIER_HIGH;
	}

	return passPercent >= STAGE_GETTING_THERE_MIN_PERCENT ? SCORE_TIER_MID : SCORE_TIER_LOW;
};

export const getVisibleChecks = ( scan ) => scan?.checks ?? [];

export const normalizeReadinessScore = ( score ) => {
	if ( 'number' !== typeof score ) {
		return null;
	}

	return Math.round( Math.min( Math.max( score, 0 ), READINESS_SCORE_MAX ) );
};

export const getBaseScore = ( scan ) => normalizeReadinessScore( scan?.score );

export const hasPendingFixes = ( checks, resolvedIds ) => checks.some( ( check ) => resolvedIds[ check.id ] );
