const MS_PER_DAY = 86400000;
const DAYS_BETWEEN_SCANS = 7;

const WEEKLY_SCORES = [
	28, 31, 31, 35, 38, 38, 42, 45, 45, 47, 50, 50, 52, 55, 58, 62,
	62, 63, 66, 69, 69, 69, 70, 74, 74, 75, 75, 76, 76, 76, 82, 88,
];

export const buildScoreHistoryDummyPoints = ( now = Date.now() ) => {
	const lastIndex = WEEKLY_SCORES.length - 1;

	return WEEKLY_SCORES.map( ( score, index ) => ( {
		scannedAt: new Date( now - ( ( lastIndex - index ) * DAYS_BETWEEN_SCANS * MS_PER_DAY ) ).toISOString(),
		score,
	} ) );
};
