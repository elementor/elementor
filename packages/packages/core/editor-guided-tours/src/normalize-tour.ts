export const SIDES = [ 'top', 'right', 'bottom', 'left' ] as const;

export type Side = ( typeof SIDES )[ number ];

export type TourStepInput = {
	target?: unknown;
	title?: unknown;
	text?: unknown;
	side?: unknown;
	clickBeforeNext?: unknown;
	rightClickBeforeNext?: unknown;
};

export type TourRequest = {
	title?: unknown;
	intro?: unknown;
	steps?: unknown;
};

export type NormalizedStep = {
	target: string;
	title: string;
	text: string;
	side?: Side;
	clickBeforeNext: boolean;
	rightClickBeforeNext: boolean;
};

export type NormalizedTour = {
	title: string;
	intro: string;
	steps: NormalizedStep[];
	errors: string[];
};

export const MIN_STEPS = 3;
export const MAX_STEPS = 12;
const MAX_TITLE_LENGTH = 80;
const MAX_TEXT_LENGTH = 500;
const MAX_INTRO_LENGTH = 600;

const ENTITIES: Record< string, string > = {
	'&amp;': '&',
	'&lt;': '<',
	'&gt;': '>',
	'&quot;': '"',
	'&#39;': "'",
	'&apos;': "'",
	'&nbsp;': ' ',
};

/**
 * Tours are plain text: tags go, a handful of entities are decoded, whitespace collapses.
 * @param value Any input; non-strings become empty.
 */
export const stripHtml = ( value: unknown ): string => {
	if ( 'string' !== typeof value ) {
		return '';
	}

	return value
		.replace( /<[^<>]*>/g, ' ' )
		.replace( /&(amp|lt|gt|quot|#39|apos|nbsp);/g, ( entity ) => ENTITIES[ entity ] ?? entity )
		.replace( /\s+/g, ' ' )
		.trim();
};

const clip = ( value: string, max: number ) =>
	value.length > max ? `${ value.slice( 0, max - 1 ).trimEnd() }…` : value;

export const normalizeTourRequest = ( request: TourRequest ): NormalizedTour => {
	const errors: string[] = [];
	const rawSteps = Array.isArray( request.steps ) ? ( request.steps as TourStepInput[] ) : [];

	if ( ! Array.isArray( request.steps ) ) {
		errors.push( 'steps must be an array.' );
	} else if ( rawSteps.length < MIN_STEPS ) {
		errors.push(
			`At least ${ MIN_STEPS } steps are required: a tour that stops right after inserting an element teaches nothing.`
		);
	} else if ( rawSteps.length > MAX_STEPS ) {
		errors.push( `At most ${ MAX_STEPS } steps are allowed; got ${ rawSteps.length }.` );
	}

	const steps: NormalizedStep[] = [];

	rawSteps.slice( 0, MAX_STEPS ).forEach( ( raw, index ) => {
		const position = index + 1;
		const target = stripHtml( raw?.target );
		const title = clip( stripHtml( raw?.title ), MAX_TITLE_LENGTH );
		const text = clip( stripHtml( raw?.text ), MAX_TEXT_LENGTH );

		if ( ! target ) {
			errors.push( `Step ${ position }: target is required.` );
		}

		if ( ! title ) {
			errors.push( `Step ${ position }: title is required.` );
		}

		if ( ! text ) {
			errors.push( `Step ${ position }: text is required.` );
		}

		let side: Side | undefined;

		if ( undefined !== raw?.side && null !== raw?.side ) {
			if ( 'string' === typeof raw.side && ( SIDES as readonly string[] ).includes( raw.side ) ) {
				side = raw.side as Side;
			} else {
				errors.push( `Step ${ position }: side must be one of ${ SIDES.join( ', ' ) }.` );
			}
		}

		steps.push( {
			target,
			title,
			text,
			side,
			clickBeforeNext: true === raw?.clickBeforeNext,
			rightClickBeforeNext: true === raw?.rightClickBeforeNext,
		} );
	} );

	return {
		title: clip( stripHtml( request.title ), MAX_TITLE_LENGTH ),
		intro: clip( stripHtml( request.intro ), MAX_INTRO_LENGTH ),
		steps,
		errors,
	};
};
