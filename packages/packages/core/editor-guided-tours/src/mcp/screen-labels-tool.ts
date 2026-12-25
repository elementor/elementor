import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { z } from '@elementor/schema';

import {
	collectScreenLabels,
	SCREEN_REGIONS,
	type ScreenLabel,
	type ScreenRegionId,
	toScreenLabel,
} from '../screen-labels';

export const SCREEN_LABELS_TOOL_NAME = 'screen-labels';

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
			'Read-only. Lists the labels visible in the editor chrome right now (top bar, left rail, side panel tabs, sections and controls, structure panel, open menus), ' +
			'with open/closed and selected state and a stable handle per entry. Call it before start-guided-tour and write every step target from its output. ' +
			'The preview canvas is not included.',
		schema: {
			regions: z
				.array( z.enum( REGION_IDS ) )
				.optional()
				.describe( 'Limit the scan to these regions. Default: all.' ),
		},
		outputSchema: {
			success: z.boolean(),
			count: z.number(),
			regions: z.array( regionSchema ),
			message: z.string(),
		},
		handler: ( { regions } ): ScreenLabelsResult => {
			const labels = collectScreenLabels().map( toScreenLabel );
			const grouped = groupScreenLabels( labels, regions );
			const count = grouped.reduce( ( total, group ) => total + group.items.length, 0 );

			return {
				success: true,
				count,
				regions: grouped,
				message: count
					? `${ count } labelled element(s) on screen. Use the handles as start-guided-tour targets.`
					: 'No labelled editor chrome is visible; the editor may still be loading.',
			};
		},
	} );
};
