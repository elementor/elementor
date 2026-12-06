import { type ElementType } from '@elementor/editor-elements';

import {
	getEditingPanelHeaderReplacement,
	registerEditingPanelHeaderReplacement,
} from '../editing-panel-header-replacement-registry';
import { mockElement } from './utils';

const mockElementType = ( key = 'e-heading' ): ElementType => ( {
	key,
	controls: [],
	propsSchema: {},
	title: key,
} );

const MockComponent = () => null;
const AnotherMockComponent = () => null;

describe( 'editing-panel-header-replacement-registry', () => {
	it( 'should return replacement when condition is met', () => {
		// Arrange
		const element = mockElement( { type: 'header-condition-met' } );
		const elementType = mockElementType( 'header-condition-met' );

		registerEditingPanelHeaderReplacement( {
			id: 'header-condition-met-replacement',
			condition: ( _, type ) => type.key === 'header-condition-met',
			component: MockComponent,
		} );

		// Act
		const result = getEditingPanelHeaderReplacement( element, elementType );

		// Assert
		expect( result?.component ).toBe( MockComponent );
	} );

	it( 'should return null when no condition is met', () => {
		// Arrange
		const element = mockElement( { type: 'header-no-condition-met' } );
		const elementType = mockElementType( 'header-no-condition-met' );

		registerEditingPanelHeaderReplacement( {
			id: 'header-no-condition-met-replacement',
			condition: ( _, type ) => type.key === 'header-other-type',
			component: MockComponent,
		} );

		// Act
		const result = getEditingPanelHeaderReplacement( element, elementType );

		// Assert
		expect( result ).toBeNull();
	} );

	it( 'should return highest priority (i.e. lowest value) replacement when multiple conditions match', () => {
		// Arrange
		const element = mockElement( { type: 'header-priority-type' } );
		const elementType = mockElementType( 'header-priority-type' );
		const HIGH_PRIORITY = 5;
		const LOW_PRIORITY = 20;

		registerEditingPanelHeaderReplacement( {
			id: 'header-priority-low',
			condition: ( _, type ) => type.key === 'header-priority-type',
			component: AnotherMockComponent,
			priority: LOW_PRIORITY,
		} );

		registerEditingPanelHeaderReplacement( {
			id: 'header-priority-high',
			condition: ( _, type ) => type.key === 'header-priority-type',
			component: MockComponent,
			priority: HIGH_PRIORITY,
		} );

		// Act
		const result = getEditingPanelHeaderReplacement( element, elementType );

		// Assert
		expect( result?.component ).toBe( MockComponent );
	} );
} );
