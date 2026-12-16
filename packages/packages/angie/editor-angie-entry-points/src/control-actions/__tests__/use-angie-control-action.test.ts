import { useControlActionsTarget } from '@elementor/editor-controls';
import { useSelectedElement } from '@elementor/editor-elements';
import { sendPromptToAngie } from '@elementor/editor-mcp';
import { renderHook } from '@testing-library/react';

import { mockAngieEntryPointsEnabled } from '../../__tests__/mock-angie-entry-points-enabled';
import { getGenerateWithAngieLabel } from '../../labels';
import { ANGIE_PROMPTS } from '../../prompts';
import { useAngieControlAction } from '../use-angie-control-action';

jest.mock( '@elementor/editor-mcp', () => ( {
	sendPromptToAngie: jest.fn(),
} ) );

jest.mock( '@elementor/editor-elements', () => ( {
	useSelectedElement: jest.fn(),
} ) );

jest.mock( '@elementor/editor-controls', () => ( {
	useControlActionsTarget: jest.fn(),
} ) );

const ELEMENT_ID = 'abc123';

describe( 'useAngieControlAction', () => {
	beforeEach( () => {
		mockAngieEntryPointsEnabled();
		jest.mocked( useSelectedElement ).mockReturnValue( {
			element: { id: 'selected-1', type: 'e-div-block' },
			elementType: null,
		} as unknown as ReturnType< typeof useSelectedElement > );
	} );

	afterEach( () => {
		jest.clearAllMocks();
	} );

	it( 'sends the control prompt to Angie when clicked', () => {
		// Arrange
		jest.mocked( useControlActionsTarget ).mockReturnValue( {
			elementId: ELEMENT_ID,
			controlType: 'inline-editing',
			bind: 'title',
			path: [ 'title' ],
		} );

		const { result } = renderHook( () => useAngieControlAction() );

		// Act
		result.current.onClick();

		// Assert
		expect( result.current.visible ).toBe( true );
		expect( result.current.title ).toBe( getGenerateWithAngieLabel() );
		expect( sendPromptToAngie ).toHaveBeenCalledWith(
			ANGIE_PROMPTS.controlHeader( {
				elementId: ELEMENT_ID,
				controlType: 'inline-editing',
				bind: 'title',
				path: [ 'title' ],
			} )
		);
	} );

	it( 'falls back to the selected element when the target has no element id', () => {
		// Arrange
		jest.mocked( useControlActionsTarget ).mockReturnValue( {
			controlType: 'image',
			bind: 'image',
			path: [ 'background', 'image' ],
		} );

		const { result } = renderHook( () => useAngieControlAction() );

		// Act
		result.current.onClick();

		// Assert
		expect( sendPromptToAngie ).toHaveBeenCalledWith(
			ANGIE_PROMPTS.controlHeader( {
				elementId: 'selected-1',
				controlType: 'image',
				bind: 'image',
				path: [ 'background', 'image' ],
			} )
		);
	} );

	it.each( [
		[ 'the control does not describe a target', null ],
		[
			'the control type has no prompt',
			{ elementId: ELEMENT_ID, controlType: 'link', bind: 'link', path: [ 'link' ] },
		],
	] )( 'is hidden when %s', ( _, target ) => {
		// Arrange
		jest.mocked( useControlActionsTarget ).mockReturnValue( target );

		// Act
		const { result } = renderHook( () => useAngieControlAction() );
		result.current.onClick();

		// Assert
		expect( result.current.visible ).toBe( false );
		expect( sendPromptToAngie ).not.toHaveBeenCalled();
	} );

	it( 'is hidden when Angie entry points are off', () => {
		// Arrange
		jest.mocked( useControlActionsTarget ).mockReturnValue( {
			elementId: ELEMENT_ID,
			controlType: 'inline-editing',
			bind: 'title',
			path: [ 'title' ],
		} );
		window.elementorEditorAngie = { showEntryPoints: false };

		// Act
		const { result } = renderHook( () => useAngieControlAction() );

		// Assert
		expect( result.current.visible ).toBe( false );
	} );

	it( 'is hidden when no element is known', () => {
		// Arrange
		jest.mocked( useControlActionsTarget ).mockReturnValue( {
			controlType: 'image',
			bind: 'image',
			path: [ 'image' ],
		} );
		jest.mocked( useSelectedElement ).mockReturnValue( {
			element: null,
			elementType: null,
		} as unknown as ReturnType< typeof useSelectedElement > );

		// Act
		const { result } = renderHook( () => useAngieControlAction() );

		// Assert
		expect( result.current.visible ).toBe( false );
	} );
} );
