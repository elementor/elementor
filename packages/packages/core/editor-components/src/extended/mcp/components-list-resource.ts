import { type MCPRegistryEntry } from '@elementor/editor-mcp';
import { __subscribeWithSelector as subscribeWithSelector } from '@elementor/store';

import { componentsSelectors } from '../../store/selectors';
import { SLICE_NAME } from '../../store/store';

export const COMPONENTS_LIST_URI = 'elementor://components/list';

function buildComponentsList() {
	const published = componentsSelectors.getComponents() ?? [];
	const unpublished = componentsSelectors.getUnpublishedComponents() ?? [];
	return [ ...published, ...unpublished ];
}

export const initComponentsListResource = ( reg: MCPRegistryEntry ) => {
	const { resource, sendResourceUpdated } = reg;

	resource(
		'components-list',
		COMPONENTS_LIST_URI,
		{ description: 'Live list of all reusable components (published and unpublished) with full component data.' },
		() => ( {
			contents: [
				{
					uri: COMPONENTS_LIST_URI,
					mimeType: 'application/json',
					text: JSON.stringify( buildComponentsList() ),
				},
			],
		} )
	);

	subscribeWithSelector(
		( state ) => state[ SLICE_NAME ],
		() => {
			sendResourceUpdated( { uri: COMPONENTS_LIST_URI } );
		}
	);
};
