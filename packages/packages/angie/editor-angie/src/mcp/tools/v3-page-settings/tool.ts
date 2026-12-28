import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { z } from '@elementor/schema';

import { handlePageSettingsTool } from './handler';

export const initV3PageSettingsTool = ( reg: MCPRegistryEntry ): void => {
	const { addTool } = reg;

	addTool( {
		name: 'v3-page-settings',
		description:
			'Read or update the Page Settings of the document open in the editor: title, excerpt, and featured image. Works in both Classic and Atomic pages. Changes show in the Page Settings panel, are undoable, and go live only when the user saves the page. The featured image must already be in the WordPress Media Library; use upload-media to import it. get returns only the fields the current document supports.',
		schema: {
			action: z
				.enum( [ 'get', 'set' ] )
				.describe( 'get returns the current values; set applies a patch (one undo step).' ),
			patch: z
				.object( {
					post_title: z.string().trim().min( 1 ).optional().describe( 'Page title. Cannot be empty.' ),
					post_excerpt: z.string().optional().describe( 'Page excerpt, plain text.' ),
					post_featured_image: z
						.object( {
							id: z.number().int().positive().describe( 'Attachment ID in the Media Library.' ),
							url: z.string().url().describe( 'Attachment URL.' ),
						} )
						.optional(),
				} )
				.optional()
				.describe( 'Values to apply. Required for set with at least one field.' ),
		},
		outputSchema: {
			success: z.boolean().optional(),
			post_title: z.string().optional(),
			post_excerpt: z.string().optional(),
			post_featured_image: z
				.object( {
					id: z.number(),
					url: z.string(),
				} )
				.optional(),
		},
		isDestructive: true,
		handler: handlePageSettingsTool,
	} );
};
