import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { type StyleDefinition } from '@elementor/editor-styles';
import { type HttpResponse, httpService } from '@elementor/http-client';
import { z } from '@elementor/schema';

import { globalClassesStylesProvider } from '../global-classes-styles-provider';
import { GLOBAL_CLASSES_URI } from './classes-resource';

const MCP_PROXY_URL = 'elementor/v1/mcp-proxy';
const TOOL_NAME = 'manage-classes';

type ManageClassesResult = Partial< StyleDefinition > & {
	status: 'ok' | 'error';
	message?: string;
};

type ManageClassesResponse = {
	status: string;
	results?: ManageClassesResult[];
	order?: string[];
};

const CLASS_LABEL_MAX_LENGTH = 50;

export const initManageClassesTool = ( reg: MCPRegistryEntry ) => {
	const { addTool } = reg;

	addTool( {
		name: TOOL_NAME,
		description:
			"Manage V4 global CSS classes on the active kit. Bulk create, update, or delete using raw CSS declarations (up to 50 operations). Duplicate labels are auto-renamed with a DUP_ prefix. Use a class for styles shared by 2+ elements; one-offs stay in the element's local style. Editing a class restyles every element that uses it, site-wide: before changing a class that existed before this conversation, tell the user, or add a variant (`button--large`) instead. When classes conflict, the one earlier in the kit order wins.",
		schema: {
			action: z.enum( [ 'create', 'update', 'delete' ] ),
			id: z
				.string()
				.optional()
				.describe( 'Class id — required for update/delete. Get from the global-classes resource.' ),
			label: z
				.string()
				.max( CLASS_LABEL_MAX_LENGTH )
				.optional()
				.describe(
					"Class name, one of four kinds. Component: `card`, `button`. Part, `{component}-{part}`: `card-title`. Variant, `{component}--{variant}`, applied with its base: `button` + `button--primary`. Layout utility, `u-{name}`: `u-row`, `u-gap-md`. Use full words (`button`, not `btn`); never name by look (`button-gold`), HTML tag (`h2`) or brand. States like hover go inside the class, not in the name. Follow the kit's own convention if it has one. Letters, digits, `-` and `_` only. Required for create."
				),
			css: z
				.string()
				.optional()
				.describe(
					'Plain CSS string. Supports &:hover/&:focus/&:active nesting and @media(--breakpoint) blocks. font-family must be a single Google Font name (no fallback stacks). In patch mode: "prop: null" removes that prop; "all: null" wipes the variant.'
				),
			mode: z
				.enum( [ 'patch', 'replace' ] )
				.optional()
				.describe(
					'Merge strategy for update — patch (default): merge incoming props with existing; replace: discard all existing variants for the breakpoints present in css. Breakpoints absent from css are kept — send an empty block (e.g. @media(--mobile) { }) to clear one. An empty css string with replace clears every variant.'
				),
		},
		outputSchema: {
			status: z.enum( [ 'ok' ] ).describe( 'Operation status' ),
			id: z.string().optional().describe( 'ID of the affected class — use for subsequent update/delete calls.' ),
			label: z.string().optional().describe( 'Final label of the class after any auto-rename.' ),
		},
		requiredResources: [
			{
				uri: GLOBAL_CLASSES_URI,
				description: 'Current global classes — check before creating to avoid duplicates',
			},
		],
		isDestructive: true,
		handler: async ( params ) => {
			const { data } = await httpService().post< HttpResponse< ManageClassesResponse > >( MCP_PROXY_URL, {
				tool: TOOL_NAME,
				input: { operations: [ params ], dry_run: true },
			} );

			const result = data.data.results?.[ 0 ];

			if ( result?.status !== 'ok' ) {
				throw new Error( result?.message || 'Unexpected response from server' );
			}

			applyInEditor( params.action, result );

			return {
				status: 'ok' as const,
				id: result.id,
				label: result.label,
			};
		},
	} );
};

const applyInEditor = ( action: 'create' | 'update' | 'delete', result: ManageClassesResult ) => {
	const { create, update, delete: remove } = globalClassesStylesProvider.actions;
	const { id, label, type, variants } = result;

	if ( ! id ) {
		throw new Error( 'Class id is missing from the response' );
	}

	switch ( action ) {
		case 'create':
			if ( ! label ) {
				throw new Error( 'Planned class is incomplete in the response' );
			}

			create?.( label, variants, id );
			break;
		case 'update':
			if ( ! label || ! type || ! variants ) {
				throw new Error( 'Planned class is incomplete in the response' );
			}

			update?.( { id, label, type, variants } );
			break;
		case 'delete':
			remove?.( id );
			break;
	}
};
