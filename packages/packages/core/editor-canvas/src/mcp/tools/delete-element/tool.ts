import { getContainer, removeElements } from '@elementor/editor-elements';
import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { z } from '@elementor/schema';
import { __ } from '@wordpress/i18n';

const TOOL_NAME = 'delete-element';
const DOCUMENT_ROOT = 'document';

const hasAncestorInSet = ( id: string, idSet: Set< string > ): boolean => {
	let current = getContainer( id )?.parent;

	while ( current ) {
		if ( idSet.has( current.id ) ) {
			return true;
		}

		current = current.parent;
	}

	return false;
};

export const initDeleteElementTool = ( reg: MCPRegistryEntry ) => {
	const { addTool } = reg;

	addTool( {
		name: TOOL_NAME,
		description:
			'Delete one or more existing elements (V3 or V4) from the currently open Elementor document. ' +
			'All deletions are grouped into a single undoable editor history entry.',
		isDestructive: true,
		schema: {
			elementIds: z
				.array( z.string().min( 1 ) )
				.min( 1 )
				.describe( 'IDs of the elements to delete from the open document.' ),
		},
		outputSchema: {
			deletedIds: z.array( z.string() ).describe( 'IDs of the deleted elements.' ),
		},
		handler: async ( { elementIds } ) => {
			const uniqueIds = [ ...new Set( elementIds ) ];

			for ( const id of uniqueIds ) {
				if ( id === DOCUMENT_ROOT ) {
					throw new Error( `Cannot delete the document root element: ${ id }` );
				}

				const container = getContainer( id );

				if ( ! container ) {
					throw new Error( `Element not found: ${ id }` );
				}

				if ( ! container.parent ) {
					throw new Error( `Cannot delete the document root element: ${ id }` );
				}

				if ( container.model.get( 'isLocked' ) ) {
					throw new Error(
						`Element is locked and cannot be deleted directly: ${ id }. Delete its parent widget instead.`
					);
				}
			}

			const idSet = new Set( uniqueIds );
			const targetIds = uniqueIds.filter( ( id ) => ! hasAncestorInSet( id, idSet ) );

			const { removedElements } = removeElements( {
				elementIds: targetIds,
				title:
					targetIds.length === 1
						? __( 'Delete element', 'elementor' )
						: __( 'Delete elements', 'elementor' ),
			} );

			return {
				deletedIds: removedElements.map( ( { containerId } ) => containerId ),
			};
		},
	} );
};
