import { collectScreenLabels, SCREEN_REGIONS, type ScreenLabelEntry, type ScreenRegionId } from './screen-labels';

export type ResolvedTarget = {
	entry: ScreenLabelEntry;
	element: Element;
	/** How the target was matched; the tool reports it so the AI can tighten a loose match. */
	match: 'handle' | 'exact' | 'case-insensitive' | 'contains';
};

type ParsedHandle = { region: ScreenRegionId; label: string; index: number | null };

const REGION_IDS = new Set< string >( SCREEN_REGIONS.map( ( region ) => region.id ) );

/**
 * `panel:Items per page#0` → region, label and occurrence. Anything else is a plain label.
 * @param target Step target string.
 */
export const parseHandle = ( target: string ): ParsedHandle | null => {
	const match = /^([a-z-]+):(.+?)(?:#(\d+))?$/.exec( target.trim() );

	if ( ! match || ! REGION_IDS.has( match[ 1 ] ) ) {
		return null;
	}

	return {
		region: match[ 1 ] as ScreenRegionId,
		label: match[ 2 ].trim(),
		index: undefined === match[ 3 ] ? null : Number( match[ 3 ] ),
	};
};

const byRegionFirst = ( region: ScreenRegionId | null ) => ( a: ScreenLabelEntry, b: ScreenLabelEntry ) => {
	if ( ! region || a.region === b.region ) {
		return 0;
	}

	if ( a.region === region ) {
		return -1;
	}

	return b.region === region ? 1 : 0;
};

const pickByLabel = (
	entries: ScreenLabelEntry[],
	label: string,
	region: ScreenRegionId | null
): Omit< ResolvedTarget, 'element' > | null => {
	const lower = label.toLowerCase();
	const strategies: Array< [ ResolvedTarget[ 'match' ], ( entry: ScreenLabelEntry ) => boolean ] > = [
		[ 'exact', ( entry ) => entry.label === label ],
		[ 'case-insensitive', ( entry ) => entry.label.toLowerCase() === lower ],
		[ 'contains', ( entry ) => entry.label.toLowerCase().includes( lower ) ],
	];

	for ( const [ match, predicate ] of strategies ) {
		const candidates = entries.filter( predicate ).sort( byRegionFirst( region ) );

		if ( candidates.length ) {
			return { entry: candidates[ 0 ], match };
		}
	}

	return null;
};

/**
 * Resolve a step target (a handle from `screen-labels`, or a plain label) against what is on screen now.
 * Handle first (its region and index), then exact, case-insensitive and substring label matches; the handle's
 * region wins ties, otherwise the first visible match in reading order does.
 * @param target  Handle or label.
 * @param entries Labels on screen; collected now by default.
 */
export const resolveTarget = (
	target: string,
	entries: ScreenLabelEntry[] = collectScreenLabels()
): ResolvedTarget | null => {
	const trimmed = ( target ?? '' ).trim();

	if ( ! trimmed ) {
		return null;
	}

	const handle = parseHandle( trimmed );

	if ( handle ) {
		const sameLabel = entries.filter(
			( entry ) => entry.region === handle.region && entry.label.toLowerCase() === handle.label.toLowerCase()
		);
		const byIndex = null === handle.index ? sameLabel[ 0 ] : sameLabel[ handle.index ] ?? sameLabel[ 0 ];

		if ( byIndex ) {
			return { entry: byIndex, element: byIndex.element, match: 'handle' };
		}
	}

	const picked = pickByLabel( entries, handle?.label ?? trimmed, handle?.region ?? null );

	return picked ? { ...picked, element: picked.entry.element } : null;
};
