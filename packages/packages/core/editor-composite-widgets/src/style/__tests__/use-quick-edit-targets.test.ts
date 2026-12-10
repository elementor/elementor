import { createMockElementType } from 'test-utils';
import { getElementClassesProp, getElementLocalStyle } from '@elementor/editor-editing-panel';
import { getElementType } from '@elementor/editor-elements';
import { renderHook } from '@testing-library/react';

import {
	cleanupRepeaterFixture,
	type RepeaterFixture,
	setupRepeaterFixture,
} from '../../general/__tests__/repeater-fixture';
import { useQuickEditTargets } from '../use-quick-edit-targets';

jest.mock( '@elementor/editor-editing-panel', () => ( {
	...jest.requireActual( '@elementor/editor-editing-panel' ),
	getElementClassesProp: jest.fn(),
	getElementLocalStyle: jest.fn(),
} ) );

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	getElementType: jest.fn(),
} ) );

describe( 'useQuickEditTargets', () => {
	let fixture: RepeaterFixture;

	beforeEach( () => {
		fixture = setupRepeaterFixture();

		jest.mocked( getElementType ).mockImplementation( ( type ) => createMockElementType( { key: type } ) );
		jest.mocked( getElementClassesProp ).mockReturnValue( 'classes' );
		jest.mocked( getElementLocalStyle ).mockReturnValue( null );
	} );

	afterEach( () => {
		cleanupRepeaterFixture();
	} );

	it( 'should target every repeater item of a repeated part and read the first one', () => {
		// Arrange
		const quickEdit = { label: 'Gap', style_prop: 'gap', targets: [ 'features', 'feature_text' ] };
		const quickEdits = [ quickEdit ];

		// Act
		const { result } = renderHook( () => useQuickEditTargets( fixture.root.id, quickEdits ) );

		// Assert
		const targets = result.current.get( quickEdit );

		expect( targets?.elementIds ).toEqual( [
			fixture.features.id,
			...fixture.texts.map( ( { id } ) => id ),
		] );
		expect( targets?.readTarget.element.id ).toBe( fixture.features.id );
	} );
} );
