import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { z } from '@elementor/schema';

import { parseHandle, resolveTarget } from '../resolve-target';
import {
	collectScreenLabels,
	SCREEN_REGIONS,
	type ScreenLabel,
	type ScreenRegionId,
	toScreenLabel,
} from '../screen-labels';
import { countWalkChanges, rememberRevealedBy, rememberSeen, rememberWalkStart } from '../walk-state';

export const SCREEN_LABELS_TOOL_NAME = 'screen-labels';

/** Time the editor gets to render what a click opened before the labels are read. */
const OPEN_SETTLE_MS = 700;

const DESTRUCTIVE_CONTROL_LABEL = /\b(publish|update|delete|discard|trash)\b/i;

const wait = ( ms: number ) => new Promise< void >( ( resolve ) => setTimeout( resolve, ms ) );

const REGION_IDS = SCREEN_REGIONS.map( ( region ) => region.id ) as [ ScreenRegionId, ...ScreenRegionId[] ];

const labelSchema = z.object( {
	handle: z.string().describe( 'Pass this back as a step target: region:Label#index.' ),
	label: z.string(),
	kind: z.string().describe( 'tab, section, button, link, select, toggle, input, control, heading or menu-item.' ),
	expanded: z.boolean().optional().describe( 'Open/closed state of a section or dropdown.' ),
	selected: z.boolean().optional().describe( 'Selected tab, pressed button or checked toggle.' ),
	disabled: z.boolean().optional(),
} );

const regionSchema = z.object( {
	region: z.enum( REGION_IDS ),
	description: z.string(),
	items: z.array( labelSchema ),
} );

export type ScreenLabelsResult = {
	success: boolean;
	count: number;
	regions: Array< { region: ScreenRegionId; description: string; items: ScreenLabel[] } >;
	/** Handles that were not on screen before `open` was clicked. */
	revealed?: string[];
	message: string;
};

export const groupScreenLabels = (
	labels: ScreenLabel[],
	only?: ScreenRegionId[]
): ScreenLabelsResult[ 'regions' ] => {
	return SCREEN_REGIONS.filter( ( region ) => ! only?.length || only.includes( region.id ) )
		.map( ( region ) => ( {
			region: region.id,
			description: region.description,
			items: labels.filter( ( label ) => label.region === region.id ),
		} ) )
		.filter( ( group ) => group.items.length > 0 );
};

export const initScreenLabelsTool = ( reg: MCPRegistryEntry ) => {
	reg.addTool( {
		name: SCREEN_LABELS_TOOL_NAME,
		description:
			'Lists the labels visible in the editor chrome right now (top bar, left rail, side panel tabs, sections and controls, structure panel, open menus), ' +
			'with open/closed and selected state and a stable handle per entry. Call it before start-guided-tour and write every step target from its output. ' +
			'Pass `open` with a handle to click that control first (a rail icon, a menu, a tab, a section, an "Add new" button) and get the labels behind it, marked as revealed: that is how you learn the path a tour must take before writing it. ' +
			'The preview canvas is not included.',
		schema: {
			regions: z
				.array( z.enum( REGION_IDS ) )
				.optional()
				.describe( 'Limit the scan to these regions. Default: all.' ),
			open: z
				.string()
				.optional()
				.describe(
					'A handle to click before reading, so the labels it reveals are listed (editor chrome only; never Publish, Update, Delete). A tab or section that is already open is not clicked again. The editor is put back as it was when start-guided-tour is called, so the tour performs these clicks for real.'
				),
		},
		outputSchema: {
			success: z.boolean(),
			count: z.number(),
			regions: z.array( regionSchema ),
			revealed: z
				.array( z.string() )
				.optional()
				.describe(
					'Handles that appeared because of `open`; target them in the step after the one that clicks `open`.'
				),
			message: z.string(),
		},
		handler: async ( { regions, open } ): Promise< ScreenLabelsResult > => {
			const read = ( only?: ScreenRegionId[] ) => {
				const entries = collectScreenLabels();

				rememberSeen( entries );

				const labels = entries.map( toScreenLabel );
				const grouped = groupScreenLabels( labels, only );
				const count = grouped.reduce( ( total, group ) => total + group.items.length, 0 );

				return { labels, grouped, count };
			};

			if ( ! open ) {
				const { grouped, count } = read( regions );

				return {
					success: true,
					count,
					regions: grouped,
					message: count
						? `${ count } labelled element(s) on screen. Use the handles as start-guided-tour targets.`
						: 'No labelled editor chrome is visible; the editor may still be loading.',
				};
			}

			const before = read();
			const resolved = resolveTarget( open );
			const label = parseHandle( open )?.label ?? open;

			if ( ! resolved ) {
				return {
					success: false,
					count: before.count,
					regions: groupScreenLabels( before.labels, regions ),
					message: `Nothing on screen matches "${ open }"; nothing was clicked. Pick a handle from the list.`,
				};
			}

			if ( DESTRUCTIVE_CONTROL_LABEL.test( resolved.entry.label ) ) {
				return {
					success: false,
					count: before.count,
					regions: groupScreenLabels( before.labels, regions ),
					message: `"${ label }" publishes, updates or deletes; it is never clicked for you.`,
				};
			}

			const alreadyOpen = true === resolved.entry.expanded || true === resolved.entry.selected;

			const changesBefore = countWalkChanges();

			if ( ! alreadyOpen ) {
				rememberWalkStart();
				( resolved.element as HTMLElement ).click?.();
				await wait( OPEN_SETTLE_MS );
			}

			const changedPage = countWalkChanges() > changesBefore;

			const after = read();
			const known = new Set( before.labels.map( ( item ) => item.handle ) );
			const revealed = after.labels.map( ( item ) => item.handle ).filter( ( handle ) => ! known.has( handle ) );

			rememberRevealedBy( revealed, resolved.entry.handle );
			const grouped = groupScreenLabels( after.labels, regions );
			const count = grouped.reduce( ( total, group ) => total + group.items.length, 0 );

			let message = `Clicked "${ label }" but no new label appeared; it may open something outside the editor chrome, or need more time.`;

			if ( alreadyOpen ) {
				message = `"${ label }" was already open; nothing was clicked. ${ count } labelled element(s) on screen.`;
			} else if ( revealed.length ) {
				message = `Opened "${ label }": ${ revealed.length } new label(s) appeared: ${ revealed.join(
					', '
				) }. In the tour, a step on ${ open } with clickBeforeNext brings the user here; the next step can target any of them.`;
			}

			if ( changedPage ) {
				message += ` "${ label }" changed the page; that change is undone when the tour starts, and the tour step that clicks it makes it for real.`;
			}

			return { success: true, count, regions: grouped, revealed, message };
		},
	} );
};
