import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { screen } from '@testing-library/react';

import PanelHeader from '../panel-header';

jest.mock( '@elementor/editor-sidebar', () => ( {
	isEditorExperienceEnabled: jest.fn(),
} ) );

describe( 'PanelHeader', () => {
	describe( 'with the Editor Experience on', () => {
		beforeEach( () => {
			jest.mocked( isEditorExperienceEnabled ).mockReturnValue( true );
		} );

		it( 'should draw a rule inside the 48px header row when divider is set', () => {
			// Act.
			renderWithTheme( <PanelHeader divider>Edit Heading</PanelHeader> );

			// Assert.
			const header = screen.getByRole( 'banner' );
			const style = getComputedStyle( header );

			expect( style.height ).toBe( '48px' );
			expect( style.boxSizing ).toBe( 'border-box' );
			expect( style.borderBottomWidth ).toBe( '1px' );
			expect( style.borderBottomStyle ).toBe( 'solid' );
		} );

		it( 'should not draw a rule when divider is not set', () => {
			// Act.
			renderWithTheme( <PanelHeader>Elements</PanelHeader> );

			// Assert.
			expect( getComputedStyle( screen.getByRole( 'banner' ) ).borderBottomStyle ).not.toBe( 'solid' );
		} );
	} );

	describe( 'with the Editor Experience off', () => {
		beforeEach( () => {
			jest.mocked( isEditorExperienceEnabled ).mockReturnValue( false );
		} );

		it( 'should not draw a rule even when divider is set', () => {
			// Act.
			renderWithTheme( <PanelHeader divider>Edit Heading</PanelHeader> );

			// Assert.
			expect( getComputedStyle( screen.getByRole( 'banner' ) ).borderBottomStyle ).not.toBe( 'solid' );
		} );
	} );
} );
