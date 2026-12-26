import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { z } from '@elementor/schema';

import { MAX_STEPS, MIN_STEPS, type NormalizedStep, normalizeTourRequest, SIDES } from '../normalize-tour';
import { findMissingPrerequisites } from '../prerequisites';
import { parseHandle, resolveTarget } from '../resolve-target';
import { collectScreenLabels } from '../screen-labels';
import { type GeneratedTourStep, getGuidedToursRunner } from '../types';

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
 * Keep every step whose target is on screen, plus steps that follow a `clickBeforeNext` step, since the click
 * can reveal their target. Anything else can never be shown and is skipped with a note.
 * @param steps
 */
export const planSteps = ( steps: PlannedStep[] ): { kept: PlannedStep[]; skipped: SkippedStep[] } => {
	const kept: PlannedStep[] = [];
	const skipped: SkippedStep[] = [];
	let afterClick = false;

	for ( const step of steps ) {
		if ( step.resolvedNow || afterClick ) {
			kept.push( step );
			afterClick = afterClick || step.clickBeforeNext || step.rightClickBeforeNext;
			continue;
		}

		skipped.push( {
			index: step.index,
			target: step.target,
			reason: 'No visible element matches this target and no earlier step clicks something that could reveal it.',
		} );
	}

	return { kept, skipped };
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
			`Call screen-labels first and use its handles as targets. ${ MIN_STEPS }–${ MAX_STEPS } steps, plain text only. ` +
			'A step with clickBeforeNext clicks its target when the user advances (opens a panel, inserts an element); a tab or collapsible section opens as soon as its step appears instead; rightClickBeforeNext opens its context menu instead, so the next step can point at a menu item such as "Create component". ' +
			'Steps whose target cannot be found are skipped and reported, never fatal. ' +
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
			skipped: z.array( z.object( { index: z.number(), target: z.string(), reason: z.string() } ) ),
			deferred: z
				.array( z.object( { index: z.number(), target: z.string() } ) )
				.describe(
					'Steps not on screen yet; they show only if an earlier click reveals them, otherwise the runner skips them.'
				),
			errors: z.array( z.string() ),
			message: z.string(),
		},
		handler: ( input ): StartGuidedTourResult => {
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
			const { kept, skipped } = planSteps( planned );

			if ( ! kept.length ) {
				return fail(
					'None of the step targets is on screen. Call screen-labels and target what it returns.',
					skipped.map( ( step ) => `Step ${ step.index + 1 } (${ step.target }): ${ step.reason }` )
				);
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

			const notes = [
				`Tour ready with ${ kept.length } step(s); a "Start tour" prompt is showing at the top of the canvas.`,
				skipped.length
					? `${ skipped.length } step(s) skipped: ${ skipped.map( ( step ) => step.target ).join( ', ' ) }.`
					: '',
				deferred.length
					? `${ deferred.length } step(s) depend on an earlier click revealing their target.`
					: '',
				unclicked.length
					? `clickBeforeNext was dropped for ${ unclicked.join(
							', '
					  ) }: a tour never clicks Publish, Update, Delete, Discard or Trash for the user; the step highlights it and the user clicks it.`
					: '',
				'Tell the user to click Start tour when ready and press Next through it; mention anything you could not show.',
				'End your reply by offering to keep the tour: if the user says yes afterwards, call save-guided-tour.',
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
