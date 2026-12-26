import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { z } from '@elementor/schema';

import { stripHtml } from '../normalize-tour';
import { getGuidedToursRunner } from '../types';

export const SAVE_GUIDED_TOUR_TOOL_NAME = 'save-guided-tour';

export type SaveGuidedTourResult = {
	success: boolean;
	tourId?: string;
	title?: string;
	savedTours: Array< { id: string; title: string } >;
	message: string;
};

export const initSaveGuidedTourTool = ( reg: MCPRegistryEntry ) => {
	reg.addTool( {
		name: SAVE_GUIDED_TOUR_TOOL_NAME,
		description:
			'Keep the most recently prepared guided tour for this user, so it can be replayed later from the editor Help menu (Tours). ' +
			'Call it when the user agrees to keep the tour you offered, or asks to save or bookmark it. Optionally rename it.',
		schema: {
			title: z.string().optional().describe( 'Name shown in the Tours menu. Defaults to the tour title.' ),
		},
		outputSchema: {
			success: z.boolean(),
			tourId: z.string().optional(),
			title: z.string().optional(),
			savedTours: z.array( z.object( { id: z.string(), title: z.string() } ) ),
			message: z.string(),
		},
		handler: async ( { title } ): Promise< SaveGuidedTourResult > => {
			const runner = getGuidedToursRunner();
			const listSaved = () =>
				( runner?.getSavedTours?.() ?? [] ).map( ( tour ) => ( { id: tour.id, title: tour.title } ) );

			if ( ! runner?.saveGeneratedTour ) {
				return {
					success: false,
					savedTours: [],
					message: 'The guided tours runner is not loaded in this editor.',
				};
			}

			if ( ! runner.getLastGeneratedTour?.() ) {
				return {
					success: false,
					savedTours: listSaved(),
					message: 'No generated tour to save. Prepare one with start-guided-tour first.',
				};
			}

			const saved = await runner.saveGeneratedTour( stripHtml( title ) );

			if ( ! saved ) {
				return { success: false, savedTours: listSaved(), message: 'Saving the tour failed.' };
			}

			return {
				success: true,
				tourId: saved.id,
				title: saved.title,
				savedTours: listSaved(),
				message: `Saved "${ saved.title }". The user can replay it from Help > Tours in the editor sidebar.`,
			};
		},
	} );
};
