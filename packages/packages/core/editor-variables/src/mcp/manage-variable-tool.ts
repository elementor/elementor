import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { type HttpResponse, httpService } from '@elementor/http-client';
import { z } from '@elementor/schema';
import { isProActive } from '@elementor/utils';

import { VARIABLE_LABEL_MAX_LENGTH } from '../utils/validations';
import {
	applyPlannedVariableChange,
	getPendingAbilityOperations,
	syncPendingVariableChangesWithDocumentSave,
} from './pending-variable-changes';
import { GLOBAL_VARIABLES_URI } from './variables-resource';

const MCP_PROXY_URL = 'elementor/v1/mcp-proxy';
const TOOL_NAME = 'manage-global-variable';
const MAX_OPERATIONS_PER_REQUEST = 50;

type ManageVariableResult = {
	status: 'ok' | 'error';
	id?: string;
	type?: string;
	label?: string;
	message?: string;
};

type ManageVariableResponse = {
	status: string;
	results?: ManageVariableResult[];
};

const VARIABLE_TYPES = {
	COLOR: 'global-color-variable',
	FONT: 'global-font-variable',
	SIZE: 'global-size-variable',
	CUSTOM_SIZE: 'global-custom-size-variable',
} as const;

export const initManageVariableTool = ( reg: MCPRegistryEntry ) => {
	const { addTool } = reg;

	syncPendingVariableChangesWithDocumentSave();
	const RUNTIME_ALLOWED_VARIABLE_TYPES = isProActive()
		? ( [ VARIABLE_TYPES.COLOR, VARIABLE_TYPES.FONT, VARIABLE_TYPES.SIZE, VARIABLE_TYPES.CUSTOM_SIZE ] as const )
		: ( [ VARIABLE_TYPES.COLOR, VARIABLE_TYPES.FONT ] as const );

	addTool( {
		name: TOOL_NAME,
		description:
			'Manage V4 global variables (color, font, size, custom-size) on the active kit. Use variables for brand colors, fonts and repeated sizes, not for a value used once. size = a number with a unit (`1.5rem`); custom-size = functions or keywords (`clamp(...)`, `auto`). font = one Google Font family name, no fallback stacks. Update needs id, label and value: to rename, keep the value; to change the value, keep the exact label. Updating a value restyles every page that uses it: before changing a variable that existed before this conversation, tell the user.',
		schema: {
			action: z.enum( [ 'create', 'update', 'delete' ] ),
			id: z
				.string()
				.optional()
				.describe( 'Variable id — required for update/delete. Get from the global-variables resource.' ),
			type: z.enum( RUNTIME_ALLOWED_VARIABLE_TYPES ),
			label: z
				.string()
				.max( VARIABLE_LABEL_MAX_LENGTH )
				.describe(
					"Variable name = the CSS property it feeds + a role or scale step. Use these names, only the ones the build needs: `color-primary`, `color-secondary`, `color-on-primary`, `color-background`, `color-background-alt`, `color-border`, `color-text`, `color-text-muted`, `color-heading`; `font-heading`, `font-body`; `font-size-sm`, `-base`, `-lg`, `-xl`, `-2xl`, `-3xl`; `line-height-body`, `line-height-heading`, `letter-spacing-heading`; `spacing-xs`, `-sm`, `-md`, `-lg`, `-xl`; `radius-sm`, `-md`, `-lg`. If none fits, add one with the same pattern (`color-success`). Never name by look (`color-navy`) or brand (`hw-`). Follow the kit's own convention if it has one, and never rename the user's variables unless asked. Letters, digits, `-` and `_` only. Required for create/update."
				),
			value: z
				.string()
				.optional()
				.describe(
					'Plain CSS value — required for create/update. Color: hex/rgba/hsl. Font: single Google Font family name only — no fallback stacks, no generic families. Size: value with unit e.g. "16px", or "auto" (Pro). Do NOT pass JSON.'
				),
		},
		outputSchema: {
			status: z.enum( [ 'ok' ] ).describe( 'Operation status' ),
			id: z.string().describe( 'Id of the affected variable — use it for subsequent update/delete calls.' ),
		},
		requiredResources: [
			{
				uri: GLOBAL_VARIABLES_URI,
				description: 'Current global variables — check before creating to avoid duplicates',
			},
		],
		isDestructive: true,
		handler: async ( params ) => {
			const pendingOperations = getPendingAbilityOperations();

			if ( pendingOperations.length >= MAX_OPERATIONS_PER_REQUEST ) {
				throw new Error( 'Too many unsaved variable changes. Save the page, then try again.' );
			}

			const { data } = await httpService().post< HttpResponse< ManageVariableResponse > >( MCP_PROXY_URL, {
				tool: TOOL_NAME,
				input: { operations: [ ...pendingOperations, params ], dry_run: true },
			} );

			const result = data.data.results?.[ pendingOperations.length ];

			if ( result?.status !== 'ok' ) {
				throw new Error( result?.message || 'Unexpected response from server' );
			}

			const id = result.id ?? params.id;

			if ( ! id ) {
				throw new Error( 'Variable id is missing from the response' );
			}

			applyPlannedVariableChange( {
				action: params.action,
				id,
				type: result.type ?? params.type,
				label: result.label ?? params.label,
				value: params.value,
			} );

			return { status: 'ok' as const, id };
		},
	} );
};
