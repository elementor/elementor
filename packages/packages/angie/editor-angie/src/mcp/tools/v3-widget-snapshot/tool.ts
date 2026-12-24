import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { z } from '@elementor/schema';

import { handleWidgetSnapshotTool } from './handler';

export const initV3WidgetSnapshotTool = ( reg: MCPRegistryEntry ): void => {
	const { addTool } = reg;

	addTool( {
		name: 'v3-widget-snapshot',
		description:
			'Start here when the user asks to convert a classic widget to an atomic widget: read everything needed to rebuild one V3 (classic, non-atomic) widget as an atomic widget: the settings the user changed with their panel labels and sections, the rendered HTML without editor markup, the CSS the widget settings produce, the stylesheet rules and @keyframes that apply to its nodes, and the computed styles of each rendered node (theme and widget defaults included). Read-only; works for the widgets elementor/get-page-structure returns empty content for. Rejects atomic elements and non-widgets. The result says whether a saved atomic widget can stand in for this one (convertibility) and ends with instructions: how to build and save it, or what to tell the user when it cannot convert. Follow them.',
		schema: {
			elementId: z.string().describe( 'ID of the V3 widget on the open document.' ),
		},
		outputSchema: {
			elementId: z.string(),
			documentId: z.number().nullable(),
			widgetType: z.string(),
			widgetTitle: z.string(),
			settings: z.array(
				z.object( {
					name: z.string(),
					label: z.string(),
					type: z.string(),
					section: z.string(),
					value: z.unknown(),
				} )
			),
			html: z.string(),
			css: z.string(),
			rules: z.string(),
			computed: z.array(
				z.object( {
					path: z.string(),
					text: z.string().optional(),
					styles: z.record( z.string() ),
				} )
			),
			truncated: z.array( z.string() ),
			convertibility: z.object( {
				status: z.enum( [ 'convertible', 'not_convertible' ] ),
				reasons: z.array( z.string() ),
			} ),
			instructions: z.string(),
		},
		isDestructive: false,
		handler: handleWidgetSnapshotTool,
	} );
};
