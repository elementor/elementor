import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { z } from '@elementor/schema';

import { MAX_STEPS, MIN_STEPS, type NormalizedStep, normalizeTourRequest, SIDES } from '../normalize-tour';
import { findMissingPrerequisites } from '../prerequisites';
import { parseHandle, resolveTarget } from '../resolve-target';
import { collectScreenLabels, type ScreenLabelEntry } from '../screen-labels';
import { type GeneratedTourStep, getGuidedToursRunner } from '../types';
import { forgetSeen, getOpener, restoreWalk, wasSeen } from '../walk-state';

export const START_GUIDED_TOUR_TOOL_NAME = 'start-guided-tour';

type SkippedStep = { index: number; target: string; reason: string };

export type StartGuidedTourResult = {
	success: boolean;
	/** The tour is prepared and waits behind a "Start tour" prompt in the editor. */
	ready: boolean;
	stepCount: number;
	skipped: SkippedStep[];
	deferred: Array< { index: number; target: string } >;
	errors: string[];
	message: string;
};

type PlannedStep = NormalizedStep & { index: number; resolvedNow: boolean };

/**
 * A step whose target is on screen can be shown. A step after a `clickBeforeNext` step can target what that click
 * reveals, but only something the AI has seen while walking the path with screen-labels: a guessed label would
 * show up as a missing step in the middle of the tour. Anything else is missing: the tour is not started around
 * it, since the missing step is usually the point of the tour and a tour of the remaining steps teaches nothing.
 * @param steps
 * @param seenBefore Whether a target was listed by screen-labels earlier (behind a click).
 * @param canReveal  Whether the walk recorded what reveals the target, so the tour can open it itself.
 */
export const planSteps = (
	steps: PlannedStep[],
	seenBefore: ( target: string ) => boolean = () => true,
	canReveal: ( target: string ) => boolean = () => false
): { kept: PlannedStep[]; skipped: SkippedStep[] } => {
	const kept: PlannedStep[] = [];
	const skipped: SkippedStep[] = [];
	let afterClick = false;

	for ( const step of steps ) {
		// A target the walk revealed (a field in a collapsed section) is opened the same way at run time.
		if ( step.resolvedNow || canReveal( step.target ) || ( afterClick && seenBefore( step.target ) ) ) {
			kept.push( step );
			afterClick = afterClick || step.clickBeforeNext || step.rightClickBeforeNext;
			continue;
		}

		skipped.push( {
			index: step.index,
			target: step.target,
			reason: afterClick
				? 'Not on screen now, and screen-labels never listed it while you walked the path: open what reveals it with screen-labels `open` and target what that lists.'
				: 'No element on screen matches this target and no earlier step clicks something that could reveal it.',
		} );
	}

	return { kept, skipped };
};

const MAX_HINTS = 3;

/**
 * Labels on screen that share a word with the missing target, so the AI can retarget without guessing.
 * @param target   Step target string.
 * @param onScreen Labels on screen.
 */
export const suggestHandles = ( target: string, onScreen: ScreenLabelEntry[] ): string[] => {
	const label = ( parseHandle( target )?.label ?? target ).toLowerCase();
	const words = label.split( /[^a-z0-9]+/ ).filter( ( word ) => word.length > 2 );
	const seen = new Set< string >();

	return onScreen
		.filter( ( entry ) => {
			const candidate = entry.label.toLowerCase();

			return candidate !== label && words.some( ( word ) => candidate.includes( word ) );
		} )
		.map( ( entry ) => entry.handle )
		.filter( ( handle ) => ! seen.has( handle ) && seen.add( handle ) )
		.slice( 0, MAX_HINTS );
};

/**
 * Collapsed sections in the target's region: a collapsed category of the elements panel removes its cards from
 * the page, so a missing card is often inside one of these.
 * @param target   Step target string.
 * @param onScreen Labels on screen.
 */
export const collapsedSectionsNear = ( target: string, onScreen: ScreenLabelEntry[] ): string[] => {
	const region = parseHandle( target )?.region;

	return onScreen
		.filter(
			( entry ) => 'section' === entry.kind && false === entry.expanded && ( ! region || entry.region === region )
		)
		.map( ( entry ) => entry.handle )
		.slice( 0, MAX_HINTS );
};

const DESTRUCTIVE_CONTROL_LABEL = /\b(publish|update|delete|discard|trash)\b/i;

/**
 * A tour never clicks a control that publishes, updates or deletes something: the user does that themselves.
 * @param target Step target string.
 */
export const isDestructiveTarget = ( target: string ): boolean =>
	DESTRUCTIVE_CONTROL_LABEL.test( parseHandle( target )?.label ?? target );

const toGeneratedStep = ( step: PlannedStep, tourId: string ): GeneratedTourStep => ( {
	id: `${ tourId }-step-${ step.index }`,
	target: step.target,
	opener: getOpener( step.target ),
	title: step.title,
	description: step.text,
	side: step.side,
	clickBeforeNext: step.clickBeforeNext,
	rightClickBeforeNext: step.rightClickBeforeNext,
	resolveTarget: () => resolveTarget( step.target )?.highlight ?? null,
	resolveClickTarget: () => resolveTarget( step.target )?.element ?? null,
} );

export const initStartGuidedTourTool = ( reg: MCPRegistryEntry ) => {
	reg.addTool( {
		name: START_GUIDED_TOUR_TOOL_NAME,
		description:
			'Prepare a guided tour of the live editor: a "Start tour" prompt appears in the editor and, once the user clicks it, driver.js highlights one editor element per step with your title and text while the user presses Next. ' +
			'Use it when the user asks to be shown or walked through something, or accepts your offer to show them; a plain how-to question gets a text answer plus the offer first. ' +
			`Call screen-labels first and use its handles as targets. As many steps as the path needs, up to ${ MAX_STEPS }; a tour that only puts an element on the page is one or two steps, never padded. Plain text only. ` +
			'A step with clickBeforeNext clicks its target when the user advances (opens a panel, inserts an element); a tab or collapsible section opens as soon as its step appears instead; rightClickBeforeNext opens its context menu instead, so the next step can point at a menu item such as "Create component". ' +
			'Does not start when a step target is not on screen: it lists the missing targets with close matches, so fix them or, when the missing control is the feature itself, answer in text that it is not available here instead of making a tour. ' +
			'Refuses when the feature needs something that does not exist yet (a global class, a variable, a component) and names the tool that creates it.',
		schema: {
			title: z.string().optional().describe( 'Short tour name, shown on the Start tour prompt.' ),
			intro: z.string().optional().describe( 'One or two sentences shown before the first step.' ),
			steps: z
				.array(
					z.object( {
						target: z
							.string()
							.describe( 'A handle from screen-labels (region:Label#index) or a visible label.' ),
						title: z.string().describe( 'Popover title, 2–5 words.' ),
						text: z.string().describe( 'Popover body, 1–2 plain sentences.' ),
						side: z.enum( SIDES ).optional().describe( 'Popover placement relative to the target.' ),
						clickBeforeNext: z
							.boolean()
							.optional()
							.describe(
								'Click the target when the user presses Next. Editor chrome only; ignored on the last step.'
							),
						rightClickBeforeNext: z
							.boolean()
							.optional()
							.describe(
								'Open the context menu of the target when the user presses Next (an element in the Structure panel, for example). The next step can then target an item of that menu.'
							),
					} )
				)
				.min( MIN_STEPS )
				.max( MAX_STEPS ),
		},
		outputSchema: {
			success: z.boolean(),
			ready: z.boolean().describe( 'The tour waits behind a "Start tour" prompt in the editor.' ),
			stepCount: z.number().describe( 'Steps handed to the tour runner.' ),
			skipped: z
				.array( z.object( { index: z.number(), target: z.string(), reason: z.string() } ) )
				.describe( 'Steps whose target is not on screen; when any is listed the tour was not started.' ),
			deferred: z
				.array( z.object( { index: z.number(), target: z.string() } ) )
				.describe(
					'Steps not on screen yet; they show only if an earlier click reveals them, otherwise the runner skips them.'
				),
			errors: z.array( z.string() ),
			message: z.string(),
		},
		handler: async ( input ): Promise< StartGuidedTourResult > => {
			const runner = getGuidedToursRunner();
			const normalized = normalizeTourRequest( input );
			const fail = ( message: string, errors: string[] = [] ): StartGuidedTourResult => ( {
				success: false,
				ready: false,
				stepCount: 0,
				skipped: [],
				deferred: [],
				errors,
				message,
			} );

			if ( ! runner ) {
				return fail( 'The guided tours runner is not loaded in this editor, so no tour can be shown.' );
			}

			if ( normalized.errors.length ) {
				return fail( 'The tour request is invalid; fix the listed errors and call again.', normalized.errors );
			}

			const missing = findMissingPrerequisites( `${ normalized.title } ${ normalized.intro }` );

			if ( missing.length ) {
				return fail(
					'The tour needs something that does not exist yet. Create it first, then call again.',
					missing
				);
			}

			// Whatever screen-labels opened while the AI walked the path is closed again, so the first step is
			// resolved against the screen the user had, and the tour's clicks really open things.
			const restored = await restoreWalk();
			const onScreen = collectScreenLabels();
			const planned: PlannedStep[] = normalized.steps.map( ( step, index ) => ( {
				...step,
				index,
				clickBeforeNext: step.clickBeforeNext && ! isDestructiveTarget( step.target ),
				resolvedNow: Boolean( resolveTarget( step.target, onScreen ) ),
			} ) );
			const unclicked = normalized.steps
				.filter( ( step ) => step.clickBeforeNext && isDestructiveTarget( step.target ) )
				.map( ( step ) => step.target );
			const { kept, skipped } = planSteps( planned, wasSeen, ( target ) => Boolean( getOpener( target ) ) );

			if ( skipped.length ) {
				return {
					...fail(
						'Not started: some step targets are not on screen. A target that appears only after a click (a card in the elements panel while another panel is open, a control in an unopened tab) needs a step before it with clickBeforeNext on what reveals it. A wrong label gets retargeted from screen-labels. Only when the control truly does not exist here (another plan, plugin or page type) make no tour: say in text that it is not available and why. Fix the steps and call again.',
						skipped.map( ( step ) => {
							const hints = suggestHandles( step.target, onScreen );
							const collapsed = collapsedSectionsNear( step.target, onScreen );

							return `Step ${ step.index + 1 } (${ step.target }): ${ step.reason }${
								hints.length ? ` Close labels on screen: ${ hints.join( ', ' ) }.` : ''
							}${
								collapsed.length
									? ` Collapsed sections that may hold it: ${ collapsed.join(
											', '
									  ) }; add a step on the section with clickBeforeNext before this one.`
									: ''
							}`;
						} )
					),
					skipped,
				};
			}

			const tourId = `generated-${ Date.now() }`;
			const tour = {
				id: tourId,
				title: normalized.title || undefined,
				intro: normalized.intro || undefined,
				steps: kept.map( ( step ) => toGeneratedStep( step, tourId ) ),
				// The full request, skipped steps included: a saved tour replays on screens where they may exist.
				spec: {
					title: normalized.title || kept[ 0 ].title,
					intro: normalized.intro,
					steps: normalized.steps,
				},
			};
			const ready = runner.offerGeneratedTour
				? runner.offerGeneratedTour( tour )
				: runner.startGeneratedTour?.( tour );
			const deferred = kept
				.filter( ( step ) => ! step.resolvedNow )
				.map( ( step ) => ( { index: step.index, target: step.target } ) );

			if ( ! ready ) {
				return fail( 'The tour runner refused the tour.', [] );
			}

			forgetSeen();

			const notes = [
				`Tour ready with ${ kept.length } step(s); a "Start tour" prompt is showing at the top of the canvas.`,
				restored
					? 'The panels and menus you opened while walking the path were closed again; the tour opens them itself.'
					: '',
				deferred.length
					? `${ deferred.length } step(s) depend on an earlier click revealing their target.`
					: '',
				unclicked.length
					? `clickBeforeNext was dropped for ${ unclicked.join(
							', '
					  ) }: a tour never clicks Publish, Update, Delete, Discard or Trash for the user; the step highlights it and the user clicks it.`
					: '',
				'Reply in two or three short sentences: what the tour will show, "click Start tour when you are ready", and an offer to keep the tour for later. Do not list the steps in chat; the tour is the explanation. If the tour ends at inserting an element because its settings were not on screen, say that asking again once it is on the page gives a tour of its settings. If the user says yes to keeping it afterwards, call save-guided-tour.',
			].filter( Boolean );

			return {
				success: true,
				ready: true,
				stepCount: kept.length,
				skipped,
				deferred,
				errors: [],
				message: notes.join( ' ' ),
			};
		},
	} );
};
