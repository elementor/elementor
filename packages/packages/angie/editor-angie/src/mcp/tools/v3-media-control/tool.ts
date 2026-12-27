import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { z } from '@elementor/schema';

import { handleMediaControlTool } from './handler';

export const initV3MediaControlTool = ( reg: MCPRegistryEntry ): void => {
	const { addTool } = reg;

	addTool( {
		name: 'v3-media-control',
		description:
			'Read or set the image of one V3 media control on one non-atomic element, such as the classic Image widget. The image must already be in the WordPress Media Library; use upload-media to import it. Rejects atomic elements and non-image controls.',
		schema: {
			action: z
				.enum( [ 'get', 'set' ] )
				.describe( 'get returns the current image; set writes a new image (one undo step).' ),
			elementId: z.string().describe( 'Element ID that owns the control.' ),
			controlName: z.string().describe( 'Control name to read or write.' ),
			value: z
				.object( {
					id: z.number().int().positive().describe( 'Attachment ID in the Media Library.' ),
					url: z.string().url().describe( 'Attachment URL.' ),
				} )
				.optional()
				.describe( 'New image. Required for set.' ),
		},
		outputSchema: {
			success: z.boolean().optional(),
			elementId: z.string(),
			controlName: z.string(),
			controlType: z.string(),
			value: z.object( {
				id: z.number(),
				url: z.string(),
			} ),
		},
		isDestructive: true,
		handler: handleMediaControlTool,
	} );
};
