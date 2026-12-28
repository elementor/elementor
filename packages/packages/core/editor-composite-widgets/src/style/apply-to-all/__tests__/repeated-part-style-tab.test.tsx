import * as React from 'react';
import { createMockElementType, mockHistoryManager, renderWithTheme } from 'test-utils';
import { ElementProvider } from '@elementor/editor-editing-panel';
import { act, fireEvent, screen } from '@testing-library/react';

import {
	cleanupRepeaterFixture,
	type RepeaterFixture,
	setupRepeaterFixture,
} from '../../../general/__tests__/repeater-fixture';
import { RepeatedPartStyleTab } from '../repeated-part-style-tab';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommandSync: jest.fn(),
} ) );

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	getElementLabel: () => 'SVG',
} ) );

jest.mock( '@elementor/editor-editing-panel', () => {
	const { createElement } = jest.requireActual( 'react' );

	return {
		...jest.requireActual( '@elementor/editor-editing-panel' ),
		StyleTab: () => createElement( 'div', null, 'Style tab' ),
		LinkedElementsProvider: ( { elementIds, children }: { elementIds: string[]; children: React.ReactNode } ) =>
			createElement( 'section', { 'aria-label': `Linked: ${ elementIds.join() }` }, children ),
	};
} );

const nextFrame = () => new Promise< void >( ( resolve ) => requestAnimationFrame( () => resolve() ) );

describe( '<RepeatedPartStyleTab />', () => {
	const historyMock = mockHistoryManager();
	let fixture: RepeaterFixture;

	beforeEach( () => {
		fixture = setupRepeaterFixture();
		historyMock.beforeEach();
	} );

	afterEach( () => {
		historyMock.afterEach();
		cleanupRepeaterFixture();
	} );

	it( 'should link the other items until the switch is turned off', async () => {
		// Arrange.
		renderWithTheme(
			<ElementProvider
				element={ { id: fixture.icons[ 0 ].id, type: 'e-svg' } }
				elementType={ createMockElementType( { key: 'e-svg' } ) }
				settings={ {} }
			>
				<RepeatedPartStyleTab />
			</ElementProvider>
		);

		const applyToAll = screen.getByRole( 'checkbox', { name: 'Apply to all' } );

		// Assert.
		expect( applyToAll ).toBeChecked();
		expect( screen.getByRole( 'region', { name: `Linked: ${ fixture.icons[ 1 ].id }` } ) ).toHaveTextContent(
			'Style tab'
		);

		// Act.
		fireEvent.click( applyToAll );
		await act( nextFrame );

		// Assert.
		expect( applyToAll ).not.toBeChecked();
		expect( screen.getByRole( 'region', { name: 'Linked:' } ) ).toHaveTextContent( 'Style tab' );
	} );
} );
