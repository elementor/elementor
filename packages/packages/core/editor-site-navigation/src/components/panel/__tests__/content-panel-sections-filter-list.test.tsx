import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { screen, waitFor } from '@testing-library/react';

import ContentPanelSectionsFilterList from '../content-panel-sections-filter-list';

jest.mock( '../../../contexts/site-content-panel-sections-filter', () => ( {
	useSiteContentPanelSectionsFilter: () => ( {
		descriptors: [
			{ id: 'pages', label: 'Pages' },
			{ id: 'posts', label: 'Posts' },
			{ id: 'popups', label: 'Popups' },
		],
		isSectionVisible: () => true,
		setSectionVisible: jest.fn(),
	} ),
} ) );

describe( 'ContentPanelSectionsFilterList', () => {
	it( 'focuses the first item when opened with the keyboard, even though every item is selected', async () => {
		renderWithTheme( <ContentPanelSectionsFilterList autoFocusItem /> );

		const items = screen.getAllByRole( 'menuitem' );

		await waitFor( () => expect( items[ 0 ] ).toHaveFocus() );
		expect( items[ 0 ] ).toHaveTextContent( 'Pages' );
	} );
} );
