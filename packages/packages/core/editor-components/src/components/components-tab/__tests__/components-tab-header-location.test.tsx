import * as React from 'react';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { __flushAllInjections as flushAllInjections } from '@elementor/locations';
import { render, screen } from '@testing-library/react';

import {
	ComponentsTabHeaderSlot,
	ComponentsTabInlineHeaderSlot,
	injectIntoComponentsTabHeader,
} from '../components-tab-header-location';

jest.mock( '@elementor/editor-sidebar', () => ( {
	isEditorExperienceEnabled: jest.fn( () => false ),
} ) );

describe( 'components tab header location', () => {
	afterEach( () => {
		flushAllInjections();
	} );

	it( 'should render injected items', () => {
		// Arrange.
		const TestAction = () => <button type="button">AI</button>;
		injectIntoComponentsTabHeader( { id: 'test-action', component: TestAction } );

		// Act.
		render( <ComponentsTabHeaderSlot /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'AI' } ) ).toBeInTheDocument();
	} );

	it( 'should render nothing when nothing is injected', () => {
		// Act.
		const { container } = render( <ComponentsTabHeaderSlot /> );

		// Assert.
		expect( container ).toBeEmptyDOMElement();
	} );

	describe( 'inline slot', () => {
		const TestAction = () => <button type="button">Angie</button>;

		beforeEach( () => {
			injectIntoComponentsTabHeader( { id: 'test-action', component: TestAction } );
		} );

		it( 'should render injected items in the legacy elements-panel tab', () => {
			// Arrange.
			jest.mocked( isEditorExperienceEnabled ).mockReturnValue( false );

			// Act.
			render( <ComponentsTabInlineHeaderSlot /> );

			// Assert.
			expect( screen.getByRole( 'button', { name: 'Angie' } ) ).toBeInTheDocument();
		} );

		it( 'should render nothing when the Components panel header holds the slot', () => {
			// Arrange.
			jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );

			// Act.
			const { container } = render( <ComponentsTabInlineHeaderSlot /> );

			// Assert.
			expect( container ).toBeEmptyDOMElement();
		} );
	} );
} );
