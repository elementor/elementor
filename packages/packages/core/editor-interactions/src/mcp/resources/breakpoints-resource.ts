import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { type ExtendedWindow } from '@elementor/editor-responsive';
import { v1ReadyEvent } from '@elementor/editor-v1-adapters';

import { CANVAS_SERVER_NAME } from './widgets-schema-resource';

export const BREAKPOINTS_SCHEMA_URI = 'elementor://breakpoints/list';
export const BREAKPOINTS_SCHEMA_FULL_URI = `${ CANVAS_SERVER_NAME }_${ BREAKPOINTS_SCHEMA_URI }`;

export const initBreakpointsResource = ( reg: MCPRegistryEntry ) => {
	const { resource, sendResourceUpdated } = reg;

	const getBreakpointsList = () => {
		const { breakpoints } = ( window as unknown as ExtendedWindow ).elementor?.config?.responsive || {};
		if ( ! breakpoints ) {
			return [];
		}
		return Object.entries( breakpoints )
			.filter( ( [ , bp ] ) => bp.is_enabled )
			.map( ( [ id, bp ] ) => {
				const { direction: constraint, label, value } = bp;
				return {
					id,
					label,
					constraint,
					value,
				};
			} );
	};

	const buildResourceResponse = () => ( {
		contents: [
			{
				uri: BREAKPOINTS_SCHEMA_URI,
				mimeType: 'application/json',
				text: JSON.stringify( getBreakpointsList() ),
			},
		],
	} );

	resource(
		'breakpoints ',
		BREAKPOINTS_SCHEMA_URI,
		{
			description: 'Breakpoints list.',
		},
		() => {
			return buildResourceResponse();
		}
	);

	window.addEventListener( v1ReadyEvent().name, () => {
		sendResourceUpdated( {
			uri: BREAKPOINTS_SCHEMA_URI,
			...buildResourceResponse(),
		} );
	} );
};
